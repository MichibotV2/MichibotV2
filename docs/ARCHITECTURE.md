# Michibot architecture

How the Michibot system fits together, how each part is organized, and where to make changes. Read this before your first change. The READMEs cover setup and commands.

- [1. The big picture](#1-the-big-picture)
- [2. Key flows](#2-key-flows)
- [3. The bot (MichibotV2)](#3-the-bot-michibotv2)
- [4. The dashboard (michibot-dashboard)](#4-the-dashboard-michibot-dashboard)
- [5. The API contract between them](#5-the-api-contract-between-them)
- [6. Configuration](#6-configuration)
- [7. Testing](#7-testing)
- [8. How-to recipes](#8-how-to-recipes)
- [9. Design decisions and known limitations](#9-design-decisions-and-known-limitations)
- [10. Glossary](#10-glossary)

---

## 1. The big picture

Michibot is a cat-themed Discord bot. People use it in two ways:

1. **In Discord:** slash commands (`/ping`, `/join`, `/create`, `/michi`, `/feed`, `/pet`, `/rename`, `/leaderboard`, `/soundboard`, `/guess`). The bot also meows on its own when someone joins or leaves a voice channel.
2. **On the web:** a soundboard where you sign in with Discord, pick a server and a voice channel, and click a sound. The bot joins that channel and plays it.

The system is three repositories:

| Repo | What it is | Tech | Local URL |
| --- | --- | --- | --- |
| **MichibotV2** | The bot **and** an HTTP API in a single Node.js process | Node 26, TypeScript, discord.js, Express, Sequelize + SQLite | `http://localhost:8081` |
| **michibot-dashboard** | The web soundboard | Next.js 15 (Pages Router), React 19, next-auth, Tailwind | `http://localhost:3000` |
| **michibot-reverse-proxy** | Nginx that maps public subdomains to the two apps (production only) | Nginx | — |

```mermaid
flowchart LR
    user([User])
    subgraph Discord
        gateway[Discord Gateway<br/>events + slash commands]
        voice[Discord Voice servers]
        oauth[Discord OAuth2]
    end
    subgraph "michibot-dashboard (Next.js)"
        ui[Browser UI<br/>/ and /play]
        auth[/api/auth/*<br/>next-auth/]
        proxy[/api/bot/*<br/>checks session/]
    end
    subgraph "MichibotV2 (one Node process)"
        bot[Discord bot<br/>src/discord]
        api[HTTP API<br/>src/api]
        voicemod[Voice playback<br/>src/voice]
        db[(SQLite<br/>data/michibot.sqlite)]
        assets[/assets/*.mp3/]
    end

    user -- uses slash commands --> gateway
    user -- browser --> ui
    ui -- sign in --> auth -- OAuth --> oauth
    ui -- "same-origin HTTP<br/>/api/bot/guilds, audios, play" --> proxy
    proxy -- "server-to-server<br/>Bearer BOT_API_SECRET" --> api
    gateway <-- websocket --> bot
    bot --> voicemod
    api --> voicemod
    api -- reads guilds/channels --> bot
    voicemod -- audio --> voice
    voicemod -- reads --> assets
    bot -- /create --> db
```

**What to remember:**

- **The bot and the API are one process and share one Discord client** (`src/discord/client.ts`). The API has no Discord connection of its own. It reads the bot's in-memory cache of guilds and channels, and asks the bot to play sounds.
- **The dashboard never talks to Discord on the bot's behalf.** It uses Discord only for login, to learn your Discord user ID. Everything else goes through the bot's API.
- **The browser never calls the bot.** It calls the dashboard's own `/api/bot/*` routes. Those check the next-auth session, then call the bot **from the server** with a shared secret (`BOT_API_SECRET`) and the user's ID taken from the session. That is why the two apps can run on different hosts with no CORS setup, and why the bot API isn't open to the internet.
- **Sounds are plain files in `MichibotV2/assets/`.** Adding an `.mp3` there makes it show up on the soundboard.
- **There is no external service besides Discord.** Text-to-speech and all Google Cloud dependencies were removed.

---

## 2. Key flows

### 2.1 Playing a sound from the dashboard

```mermaid
sequenceDiagram
    actor U as User
    participant D as Dashboard (browser)
    participant NA as next-auth (/api/auth)
    participant DO as Discord OAuth
    participant P as Dashboard server (/api/bot/*)
    participant API as Bot API :8081
    participant C as discord.js client (cache)
    participant V as src/voice

    U->>D: open http://localhost:3000, click "Sign In"
    D->>NA: signIn('discord')
    NA->>DO: OAuth2 (scope: identify)
    DO-->>NA: Discord user ID
    NA-->>D: session cookie (session.user.id = Discord user ID)
    D->>D: redirect to /play

    par load data (useSoundboard hook)
        D->>P: GET /api/bot/guilds (cookie)
        P->>P: requireUser(): no session → 401
        P->>API: GET /guilds/<session user id> + Bearer secret
        API->>C: for each guild: is this user a member?
        API-->>P: [{guildId, guildName, voiceChannels}]
        P-->>D: same JSON
    and
        D->>P: GET /api/bot/audios
        P->>API: GET /audios + Bearer secret
        API-->>D: ["meow.mp3", ...] (files in assets/), via P
    end

    U->>D: pick server + channel, click a sound
    D->>P: POST /api/bot/play {channelId, sound}
    P->>API: POST /play {userId: <from session>, channelId, sound} + Bearer secret
    API->>API: wrong/missing secret → 401, unknown sound → 400
    API->>C: not a voice channel → 404, user can't join it → 403
    API->>V: connectToChannel() + playSound(disconnectAfter: true)
    API-->>P: 200 {channelId, sound}
    P-->>D: 200 (or the bot's error status + {error})
    V-->>U: 🐱 meow in the voice channel, then the bot leaves
```

### 2.2 A slash command

```mermaid
sequenceDiagram
    actor U as User in Discord
    participant G as Discord Gateway
    participant E as events/interactionCreate.ts
    participant R as commands/index.ts
    participant CMD as commands/<name>.ts

    U->>G: /join
    G->>E: InteractionCreate event
    E->>R: findCommand("join")
    R-->>E: Command { data, execute }
    E->>CMD: execute(interaction)
    CMD-->>U: reply (ephemeral = only the user sees it)
    Note over E: Errors thrown by execute() are caught here,<br/>logged, and answered with "Something went wrong"
```

Slash commands must be **registered** with Discord before they appear in the client. `src/discord/registerCommands.ts` does this on every startup, when the client fires `ClientReady`.

### 2.3 Automatic meows

- **Someone joins or leaves a voice channel:** `events/voiceStateUpdate.ts` makes the bot join that channel and play `meow.mp3` (joined) or `sad-meow.mp3` (left). The bot ignores its own voice changes. It stays connected afterwards.
- **`/join` inactivity monitor:** `voice/inactivityMonitor.ts` listens to who is speaking. Every 5 s it checks whether anyone has been silent for more than 90 s, and if so plays `darkusmeow2.mp3`. There is one monitor per guild. Running `/join` again replaces it, and it stops by itself when the voice connection is destroyed.

### 2.3b `/guess` (Guess the meow)

`/guess` starts a round in `game/guessRound.ts` (one per guild, in memory), plays the answer in the caller's voice channel and posts 4 buttons (`guess:<roundId>:<sound>`). The first correct click wins 10 coins (`User.currency`; the row is created if needed); wrong clickers are blocked for the round; after 20 s the answer is revealed. The bot leaves the channel when the round ends, unless a `/join` inactivity monitor is running in that guild.

### 2.4 Startup (`src/index.ts`)

```
assertConfig()        fail fast if TOKEN / CLIENT_ID / BOT_API_SECRET are missing
connectDatabase()     open SQLite, create/alter tables to match the models
startDiscordBot()     wire event handlers, log in (commands register on ClientReady)
startApi()            Express listens on API_PORT (8081)
```

The API starts **after** login, so API requests never see a half-initialized client. The `requireReady` middleware still returns `503` if the gateway connection drops.

---

## 3. The bot (MichibotV2)

### 3.1 Folder structure

```
src/
├── index.ts                    Entry point (startup order above)
├── config.ts                   ★ The ONLY place that reads process.env
│
├── discord/                    Everything that talks to the Discord gateway
│   ├── client.ts               The single shared discord.js Client
│   ├── index.ts                startDiscordBot(): wire events + login
│   ├── registerCommands.ts     Upload slash command definitions to Discord
│   ├── interactions.ts         Helpers: reply(), getMemberVoiceChannel()
│   ├── commands/               One file per slash command
│   │   ├── types.ts            The Command interface: { data, execute }
│   │   ├── index.ts            ★ Command registry: add new commands here
│   │   ├── ping.ts
│   │   ├── join.ts
│   │   ├── create.ts
│   │   ├── michi.ts, feed.ts, pet.ts, rename.ts   Michi care (thin: rules are in game/)
│   │   ├── leaderboard.ts      /leaderboard: top 10 of this server + the caller's rank
│   │   ├── michiHelpers.ts     getCallerMichi(): load the caller's User or ask for /create
│   │   ├── guess.ts            /guess: "Guess the meow" mini-game (customId `guess:<roundId>:<sound>`)
│   │   └── soundboard.ts       /soundboard: button per sound (customId `sound:<file>`)
│   ├── buttons/                Button click handlers, routed by customId prefix
│   │   ├── index.ts            ★ Button registry: add new prefixes here
│   │   ├── guess.ts            `guess:` buttons: first correct click wins coins
│   │   └── sound.ts            `sound:` buttons: join the clicker's channel, play, leave
│   └── events/                 One file per Discord event handler
│       ├── interactionCreate.ts   Routes slash commands to commands/ and buttons to buttons/
│       └── voiceStateUpdate.ts    Join/leave meows
│
├── game/                       Pure game rules (Michi care, guess rounds): no Discord, no DB
│   ├── index.ts
│   ├── guessRound.ts           Guess the meow: pickOptions(), round state machine, one round per guild (in memory)
│   ├── leaderboard.ts          rankMichis(), findRank(): sort + rank (used by the command and the API)
│   └── rules.ts                ★ All tuning numbers (GAME) + applyDecay/feed/pet
│
├── voice/                      Audio and voice connections (no Discord commands here)
│   ├── index.ts                Public exports of the module
│   ├── connection.ts           connectToChannel(channel)
│   ├── player.ts               playSound(connection, sound, { disconnectAfter })
│   ├── sounds.ts               listSounds(), isKnownSound(): the assets/ folder
│   └── inactivityMonitor.ts    The /join "meow at quiet users" feature
│
├── api/                        HTTP API, called only by the dashboard's server
│   ├── index.ts                startApi(): listen on the port
│   ├── app.ts                  createApp(client, { apiSecret }): builds the Express app (used by tests)
│   ├── openapi.ts              OpenAPI spec shown as Swagger UI at /docs (update with every route change)
│   ├── types.ts                ★ Request/response shapes (the contract with the dashboard)
│   ├── middleware/
│   │   ├── requireApiKey.ts    401 unless `Authorization: Bearer <BOT_API_SECRET>`
│   │   └── requireReady.ts     503 until the Discord client is logged in
│   └── routes/
│       ├── guilds.ts           GET /guilds, GET /guilds/:userId
│       ├── leaderboard.ts      GET /leaderboard?guildId=
│       ├── play.ts             POST /play
│       └── sounds.ts           GET /audios
│
└── db/                         Persistence (Sequelize + SQLite)
    ├── index.ts                connectDatabase(); re-exports models
    ├── sequelize.ts            The Sequelize instance
    ├── leaderboard.ts          getGuildLeaderboard(guild): users who are members of the guild, ranked
    └── models/
        └── User.ts             A user's Michi profile

tests/                          Jest tests (one file per area), mirrors src/
assets/                         Playable sounds (*.mp3, *.wav, *.ogg)
data/                           SQLite database (git-ignored, created on first run)
docs/                           This document
```

### 3.2 Dependency rules

Modules depend in one direction only:

```mermaid
flowchart TD
    index[index.ts] --> discord & api & db & config
    discord[discord/] --> voice & db & game & config
    api[api/] --> voice & db & config
    voice[voice/] --> config
    db[db/] --> game & config
    game[game/]
    config[config.ts]
```

- `game/` is pure TypeScript: it imports nothing from the project. Commands load the `User`, call a rule with `new Date()`, and save the result.
- `voice/` and `db/` never import from `discord/` or `api/`. They are building blocks that both the bot and the API use.
- `api/` doesn't import `discord/` code. It receives the `Client` and the secret as function arguments (`createApp(client, { apiSecret })`), which is what lets the tests pass in a fake client.
- Only `config.ts` reads `process.env`. If you need a new setting, add it there.
- Import a module through its `index.ts` (`from "../../voice"`), not its internal files, unless you are inside that module.

### 3.3 Data model

There is one table, created and kept up to date automatically by `sequelize.sync({ alter: true })` (there are no migrations):

| `User` column | Type | Notes |
| --- | --- | --- |
| `id` | string, PK | Discord user ID |
| `michiName` | string | defaults to `"DefaultMichi"` on `/create` |
| `currency` | integer | default 0, coins from `/feed` and `/pet` |
| `level` | integer | default 1, derived from `xp` and kept for sorting |
| `xp` | integer | total XP, default 0 |
| `fullness` | integer | 0-100 (100 = best), the value at `lastFedAt`; default 80 |
| `happiness` | integer | 0-100, the value at `lastPetAt`; default 80 |
| `lastFedAt`, `lastPetAt` | datetime, nullable | null = no decay yet |

Decay is computed when stats are read (`applyDecay`); only `/feed` and `/pet` write.
| `createdAt`, `updatedAt` | datetime | added by Sequelize |

Model attributes are declared with `declare` (`declare michiName: string`), **not** as class fields. Class fields would shadow Sequelize's getters and every value would read as `undefined`.

---

## 4. The dashboard (michibot-dashboard)

### 4.1 Folder structure

```
src/
├── pages/                      Next.js Pages Router: one file = one route
│   ├── _app.tsx                Wraps all pages in <SessionProvider> (next-auth)
│   ├── index.tsx               "/": invite card; redirects to /play when signed in
│   ├── play/index.tsx          "/play": the soundboard (layout only, logic is in the hook)
│   └── api/                    Server-side routes (run on the dashboard's server, not in the browser)
│       ├── auth/[...nextauth].ts   Discord login (options live in src/server/auth.ts)
│       └── bot/                ★ Proxy to the bot API: check session → call bot with the secret
│           ├── guilds.ts       GET  /api/bot/guilds → bot GET /guilds/<session user id>
│           ├── audios.ts       GET  /api/bot/audios → bot GET /audios
│           └── play.ts         POST /api/bot/play   → bot POST /play {userId from session, ...}
├── server/                     Server-only code: never import it from components or hooks
│   ├── auth.ts                 next-auth options; puts the Discord user ID in session.user.id
│   ├── botApi.ts               callBot(): fetch to BOT_API_URL with BOT_API_SECRET
│   └── requireUser.ts          Session check for API routes (401 if signed out)
├── hooks/
│   └── useSoundboard.ts        ★ All /play state + API calls (guilds, channels, sounds, play)
├── components/                 Presentational only: receive props, render, no API calls
│   ├── Header.tsx              Sign in / out + avatar
│   ├── Main.tsx                Lays out the selectors + sound board
│   ├── GuildSelector.tsx       Picking a server also fills the channel list
│   ├── ChannelSelector.tsx
│   ├── SoundBoard.tsx          One cat-GIF button per sound
│   ├── DiscordInvite.tsx       "Add the bot to your server" card
│   └── Footer.tsx
├── services/                   Browser-side API client
│   ├── axiosInstance.ts        Base URL = /api/bot (same origin, never the bot directly)
│   └── apiService.ts           getGuilds(), getAvailableAudios(), playSound()
├── types/
│   └── api.ts                  ★ Copy of the bot's API response types
└── styles/globals.css          Tailwind layers
__tests__/                      One test per component/hook (+ snapshots)
public/                         Static files (avatar images, favicon)
```

### 4.2 Layers

```
BROWSER                                          DASHBOARD SERVER                 BOT
pages/ → hooks/ → services/ ──HTTP /api/bot/*──▶ pages/api/bot/* → server/botApi ──Bearer secret──▶ API
components/  (pure UI: props in, JSX out)
```

- Keep API calls out of components. Components stay easy to test (snapshot + props), and all the data logic lives in one hook.
- **Anything with a secret lives in `src/server/` or `src/pages/api/`.** Those run only on the server. If a component or hook imports from `src/server/`, the secret could end up in the browser bundle.

### 4.3 Authentication

next-auth with the Discord provider, scope `identify` only, sessions stored as JWTs (no database). The `jwt` callback stores the Discord account ID in `token.sub`, and the `session` callback copies it to `session.user.id`. API routes read it on the server with `getServerSession()` (see `src/server/requireUser.ts`) and forward it to the bot. The browser never chooses which user ID is sent.

---

## 5. The API contract between them

There are two hops. The **browser ↔ dashboard** hop (`/api/bot/*`) is authenticated by the next-auth session cookie. The **dashboard server ↔ bot** hop is authenticated by the shared secret. JSON everywhere; errors are `{ "error": "message" }`.

**Bot API** (base URL locally `http://localhost:8081`). Every route except `/health` needs `Authorization: Bearer <BOT_API_SECRET>` (otherwise **401**). There is no CORS: browsers are not meant to call it.

| Method & path | Needs bot ready | Success | Errors |
| --- | --- | --- | --- |
| `GET /health` | no (public) | `{ status: "ok", discord: "ready" or "starting" }` | — |
| `GET /audios` | no | `string[]`: file names in `assets/` | 401, 500 if the folder is unreadable |
| `GET /guilds` | yes | raw discord.js guild objects (debugging only) | 401, 503 |
| `GET /leaderboard?guildId=` | yes | `LeaderboardEntryDto[]` (top 50 of that guild's members, by level, XP, coins) | 400 no `guildId`, 401, 404 unknown guild, 503 |
| `GET /guilds/:userId` | yes | `GuildDto[]` = `{ guildId, guildName, voiceChannels: {id, name}[] }`: only guilds shared with the user, and only voice channels they can view and connect to | 401, 503 |
| `POST /play` `{ userId, channelId, sound }` | yes | `{ channelId, sound }`. The bot joins, plays, and leaves | 400 missing userId or unknown sound, 401, 403 user can't join the channel, 404 not a voice channel, 503 |

**Dashboard routes** (what the browser calls). They pass the bot's status and body through unchanged.

| Browser calls | Dashboard sends to the bot | Extra errors |
| --- | --- | --- |
| `GET /api/bot/guilds` | `GET /guilds/<session user id>` | 401 signed out, 405, 502 bot unreachable |
| `GET /api/bot/audios` | `GET /audios` | 401, 405, 502 |
| `POST /api/bot/play` `{ channelId, sound }` | `POST /play { userId: <session user id>, channelId, sound }` | 400 bad body, 401, 405, 502 |

The types are defined in `MichibotV2/src/api/types.ts` and **copied** into `michibot-dashboard/src/types/api.ts`. When you change a response, update both files in the same piece of work. There's no shared package, because the repos are separate.

---

## 6. Configuration

### Bot (`MichibotV2/.env`, template in `.env.example`)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `TOKEN` | yes | — | Bot token |
| `CLIENT_ID` | yes | — | Discord application ID |
| `BOT_API_SECRET` | yes | — | Shared secret for the HTTP API; same value as in the dashboard |
| `DEV_GUILD_ID` | no | — | Register commands only in this guild (they update instantly). Without it they register globally, which is slow |
| `API_PORT` | no | `8081` | HTTP API port |
| `DB_STORAGE` | no | `./data/michibot.sqlite` | SQLite file |

`.env` is loaded with Node's built-in `process.loadEnvFile()`; there's no `dotenv` package. Tuning constants (sound names, inactivity timings) are in `src/config.ts`.

### Dashboard (`michibot-dashboard/.env.local`, template in `.env.example`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | yes | OAuth app. Redirect: `http://localhost:3000/api/auth/callback/discord` |
| `NEXTAUTH_SECRET` | yes | Signs session JWTs |
| `NEXTAUTH_URL` | yes | `http://localhost:3000` |
| `BOT_API_URL` | no | Bot API base URL (default `http://localhost:8081`). Server-side, read at **runtime**, so pointing the dashboard at a bot on another host needs no rebuild |
| `BOT_API_SECRET` | yes | Same value as the bot's `BOT_API_SECRET`. Server-side only |
| `NEXT_PUBLIC_BOT_CLIENT_ID` | no | Bot to invite from the landing page (inlined at build time) |

Only variables starting with `NEXT_PUBLIC_` reach the browser. **Never** give a secret that prefix.

---

## 7. Testing

| | Bot | Dashboard |
| --- | --- | --- |
| Runner | Jest + ts-jest, Node environment | Jest via `next/jest`, jsdom |
| Location | `tests/*.test.ts` | `__tests__/*.test.tsx` |
| What's covered | API routes incl. the secret and the 403 permission check (supertest + a fake Discord client, voice mocked), the command registry, the reply helper, the sound allow-list | Every component (behavior + snapshot), the `useSoundboard` hook (API mocked), the `/api/bot/*` routes (session and `fetch` mocked) |
| Run everything | `npm run check` (lint + typecheck + tests) | `npm run check` |

Both repos run `npm run check` and `npm run build` on every PR to `dev`, `pre` and `master` (`.github/workflows/pr.yml`).

A PR review agent is available as a template in `docs/workflows/claude-review.yml` (a maintainer copies it to `.github/workflows/`); its rules are in CLAUDE.md → "Reviewing a PR".

What isn't tested automatically: real voice playback, and the Discord events themselves. Test those by hand in a Discord server (see the README).

**Patterns to copy:**

- To test a bot API route, build the app with `createApp(fakeClient(), { apiSecret })` and call it with `supertest`, sending the `Authorization` header. See `tests/api.test.ts`.
- To test a dashboard API route, mock `getServerSession` and `fetch`, then call the handler with small req/res doubles. See `__tests__/botApiRoutes.test.ts`.
- To test a component, render it with props and add a `toMatchSnapshot()`. After an intended markup change, run `npx jest -u`.

---

## 8. How-to recipes

### Add a slash command (bot)
1. Create `src/discord/commands/<name>.ts`:
   ```ts
   import { SlashCommandBuilder } from "discord.js";
   import { reply } from "../interactions";
   import { Command } from "./types";

   export const hello: Command = {
     data: new SlashCommandBuilder().setName("hello").setDescription("Says hi"),
     async execute(interaction) {
       await reply(interaction, `Hi ${interaction.user.username}! 🐱`);
     },
   };
   ```
2. Add it to the `commands` array in `src/discord/commands/index.ts`.
3. Restart `npm run dev`. With `DEV_GUILD_ID` set, the command shows up right away. `tests/commands.test.ts` checks it automatically.

### Add a sound
Drop the file into `MichibotV2/assets/`. It shows up in `GET /audios` and on the soundboard.

### Add an API endpoint
1. **Bot:** create `src/api/routes/<name>.ts` that exports `xRouter = (client) => Router()`, and mount it in `src/api/app.ts` (after `requireApiKey`, so it's protected; add `requireReady(client)` if it uses Discord data). If it acts on behalf of a user, take a `userId` and check that user's Discord permissions, as `routes/play.ts` does.
2. **Types:** add the shapes to `src/api/types.ts` **and** `michibot-dashboard/src/types/api.ts`.
3. **Dashboard server:** add `src/pages/api/bot/<name>.ts`: check the method, call `requireUser()`, then `callBot()`. Take the user ID from the session, never from the request body.
4. **Dashboard browser:** add a function to `src/services/apiService.ts` that calls `/api/bot/<name>`.
5. **Tests:** `tests/api.test.ts` (bot) and `__tests__/botApiRoutes.test.ts` (dashboard).

### Add a database column or model
- New column: add it to the model's `declare` fields **and** to `init({...})`. `sync({ alter: true })` adds it on the next start.
- New model: create `src/db/models/<Name>.ts` (copy `User.ts`) and export it from `src/db/index.ts`. The export is what makes `sync()` create the table.

### Add a setting
Add it to `config` in `src/config.ts` (reading from `process.env` with a default), document it in `.env.example`, and use `config.x.y` in the code.

### Add a page or UI feature (dashboard)
- A route goes in `src/pages/`. Its state and API calls go in a hook in `src/hooks/`, and its UI in `src/components/`.
- Style with Tailwind and the Discord palette in `tailwind.config.ts` (`discord-dark`, `discord-blurple`, …).
- Add a test in `__tests__/`.

---

## 9. Design decisions and known limitations

**Decisions**

| Decision | Why |
| --- | --- |
| Bot and API in one process | The API needs the bot's live Discord connection and cache. A second process would need its own login and some way to talk to the bot. |
| SQLite through Sequelize, no migrations | A single small table with no ops overhead. `alter: true` is enough at this size. Switch to migrations before storing data you can't afford to lose. |
| Commands as `{ data, execute }` objects in a registry | The pattern the discord.js guide uses. Adding a command touches two places, and a test checks every command automatically. |
| `createApp(client)` separate from `listen()` | Routes can be tested without a network port or a real Discord login. |
| Types copied between the repos, not shared | The repos are separate (they may be deployed to different hosts); one small file is cheaper than a shared package. |
| Dashboard server proxies the bot API (backend-for-frontend) | The browser only talks to its own origin. The bot API stays private behind a shared secret, user IDs come from the verified session, there's no CORS, and the bot's address is runtime config, so the two apps can live on different hosts. |

**Known limitations** (good first issues)

- **One shared secret, no rotation.** Changing `BOT_API_SECRET` means updating both apps at once. Anyone who gets the secret can call the bot API with any `userId`, so treat it like a password. Use HTTPS between the apps when they're on different hosts.
- There's no rate limiting: a signed-in user can spam `/api/bot/play` (the UI waits 1 s between clicks, but the API doesn't enforce it).
- `POST /play` disconnects the bot after the sound. If the bot was in that guild because of `/join`, the connection is destroyed and the inactivity monitor stops too.
- The join/leave meows keep the bot in the channel; nothing makes it leave later.
- The cat GIFs on the soundboard are hard-coded Giphy URLs in `SoundBoard.tsx`.
- Production deployment (Raspberry Pi, `deploy.yml`) is not covered here. Its port settings don't match the code yet, and Node 26 has no 32-bit ARM Docker image.

---

## 10. Glossary

| Term | Meaning |
| --- | --- |
| **Guild** | Discord's API name for a server. |
| **Intents** | The categories of events the bot subscribes to (`Guilds`, `GuildVoiceStates`). Without an intent, the matching events never arrive. |
| **Slash command / interaction** | A `/command` typed by a user. It arrives as an `Interaction`, which must be answered within 3 s (or deferred with `deferReply()`). |
| **Ephemeral reply** | A reply only the command's author can see. |
| **Registering commands** | Uploading command definitions to Discord. Guild commands appear instantly; global ones can take a while. |
| **Voice connection** | The bot's audio link to one voice channel. There's at most one per guild, and connecting to another channel in the same guild moves the bot. |
| **Audio player / resource** | `@discordjs/voice` objects: a resource is a file to play, a player plays it into the connections subscribed to it. |
| **DAVE** | Discord's end-to-end voice encryption. `@discordjs/voice` ≥ 0.19 supports it; older versions can no longer connect. |
| **next-auth session** | The signed-in user, stored in a signed cookie (JWT). `useSession()` reads it in React. |
