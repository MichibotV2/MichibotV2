# MichibotV2

A Discord bot with a cat personality ("michi"). It meows when people join or leave voice channels, keeps a small per-user profile in SQLite, and runs an HTTP API that the web soundboard ([michibot-dashboard](../michibot-dashboard)) uses to play sounds.

📐 **Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first.** It explains how the bot, the API and the dashboard fit together, where code goes, and step-by-step recipes for common changes.

This README covers **local development**.

## The Michibot workspace

| Repo | Role | Local URL |
| --- | --- | --- |
| **MichibotV2** (this repo) | Discord bot + HTTP API (one process) | `http://localhost:8081` |
| [michibot-dashboard](../michibot-dashboard) | Next.js soundboard; its **server** calls this API with a shared secret | `http://localhost:3000` |
| [michibot-reverse-proxy](../michibot-reverse-proxy) | Nginx for production; **not needed locally** | — |

---

## Quick start

Prerequisites: **Node.js 26** (pinned in `.nvmrc`; with nvm-windows: `nvm install 26` then `nvm use 26`), and a Discord application with a bot user invited to a test server.

```bash
cp .env.example .env      # fill in TOKEN, CLIENT_ID, BOT_API_SECRET (and DEV_GUILD_ID, recommended)
npm install
npm run dev               # tsx watch: restarts on every change in src/
```

A working startup prints:
```
Database ready: …/data/michibot.sqlite
API listening on http://localhost:8081
Logged in as <bot>#1234
Registered 3 slash commands in guild <id>.
```

Run commands from the repo root; the SQLite path is relative to it.

## Environment variables (`.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `TOKEN` | **yes** | Bot token (developer portal → Bot) |
| `CLIENT_ID` | **yes** | Application ID (developer portal → General Information) |
| `BOT_API_SECRET` | **yes** | Shared secret for the HTTP API. Use the **same** value in the dashboard's `.env.local`. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `DEV_GUILD_ID` | recommended | Your test server's ID. Commands register only there, and changes appear instantly. Without it they register globally, which can take a while |
| `API_PORT` | no | Default `8081` |
| `DB_STORAGE` | no | Default `./data/michibot.sqlite` |

The bot refuses to start, with a clear error, if `TOKEN`, `CLIENT_ID` or `BOT_API_SECRET` is missing. All settings are read in [src/config.ts](src/config.ts). `.env` and `.env.local` are git-ignored: **never commit or print them.**

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Run with auto-restart (tsx watch) |
| `npm run check` | **Lint + typecheck + tests. Run before every push** (CI runs it on PRs) |
| `npm run lint` / `npm run lint:fix` | ESLint (+ Prettier as a lint rule) |
| `npm run typecheck` | TypeScript only |
| `npm test` / `npm run test:watch` / `npm run test:coverage` | Jest |
| `npm run build` then `npm start` | Compile to `dist/` and run it |
| `npm run docker:dev` | Build and run in Docker with `.env.local` (port 8081, database in `./data`) |

## Trying it out

- **Discord:** `/ping`, `/invite` (private greeting plus a link to add the bot to any server), `/join` (the bot stays and meows at people who are quiet for 90 s), `/create` (your Michi profile), `/michi` (see its level, hunger, happiness and coins), `/feed` (1 h cooldown), `/pet` (10 min cooldown), `/rename <name>`, `/leaderboard` (top 10 Michis of the server) and `/soundboard` (a button per sound; click one to play it in your voice channel) and `/guess` (a mystery sound plays in your voice channel; the first to click the right name out of 4 wins 10 coins, 20 s per round). Join or leave a voice channel to hear a meow.
- **API:** every route except `/health` needs `Authorization: Bearer <BOT_API_SECRET>`.
  ```bash
  curl http://localhost:8081/health
  S=<your BOT_API_SECRET>
  curl -H "Authorization: Bearer $S" http://localhost:8081/audios
  curl -H "Authorization: Bearer $S" http://localhost:8081/guilds/<yourDiscordUserId>
  curl -X POST http://localhost:8081/play -H "Authorization: Bearer $S" -H "Content-Type: application/json" \
       -d '{"userId":"<yourDiscordUserId>","channelId":"<voiceChannelId>","sound":"meow.mp3"}'
  ```
  Swagger UI with all endpoints is at `http://localhost:8081/docs/` (it also needs the Bearer secret, e.g. via a header-injecting browser extension; the spec lives in [src/api/openapi.ts](src/api/openapi.ts)).
  To get IDs in Discord, turn on Settings → Advanced → Developer Mode, then right-click a user or channel → Copy ID.
- **With the UI:** run [michibot-dashboard](../michibot-dashboard) (`npm run dev`) and open `http://localhost:3000`.

## Project layout (short version)

```
src/
├── index.ts        startup: config → database → Discord login → API
├── config.ts       the only place that reads environment variables
├── discord/        client, slash commands (commands/), event handlers (events/)
├── voice/          connecting to voice channels and playing sounds
├── api/            Express app (app.ts), routes/, the API types shared with the dashboard
└── db/             Sequelize + SQLite, models/
tests/              Jest tests
assets/             the sounds (drop an .mp3 here and it appears on the soundboard)
docs/               ARCHITECTURE.md
```

For the full breakdown, the dependency rules between folders, and recipes ("add a command", "add an endpoint", "add a DB column"), see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Conventions

- **Prettier:** double quotes, trailing commas. `npm run lint:fix` formats everything.
- **Unused variables** are errors unless they start with `_`.
- **Settings** go through `config.ts`; never read `process.env` anywhere else.
- **Module boundaries:** import through a folder's `index.ts` (`from "../../voice"`). `voice/` and `db/` must not import from `discord/` or `api/`.
- **Tests** go in `tests/<area>.test.ts`. Every PR to `dev`, `pre` or `master` must pass `npm run check` and `npm run build`.
- **Branches:** `dev` → `pre` → `master`.
- Comments and logs in English or Spanish are both fine.

> Deployment (Raspberry Pi via `.github/workflows/deploy.yml` on push to `master`) is out of scope for local work. Don't change it unless you're asked to.

## Issue automation with Claude

Claude helps with issues through GitHub Actions (`.github/workflows/claude*.yml`); its rules are in [CLAUDE.md](CLAUDE.md).

| You do | Claude does |
| --- | --- |
| Open an issue | Comments: doable?, plan, size, priority. Adds `triage:*`, `priority:*`, `size:*` labels. Issues from people without write access are picked up by the Monday sweep. |
| Add the label **`claude:implement`** | Implements it on a branch from `dev`, runs `npm run check` + `npm run build`, opens a PR into `dev`, and links it on the issue |
| Comment **`@claude …`** on an issue or PR | Answers, or pushes the requested changes to the PR branch |
| Review and merge the PR | Never merges anything itself |

Only people with write access can trigger Claude. Read an issue before labeling it `claude:implement`: the label is your approval.

## Gotchas

- **Global vs guild commands:** without `DEV_GUILD_ID`, a command you add or change can take a while to appear. If you register both ways, the commands show up **twice** in that server.
- **Shared bot token:** if your `.env` uses the production bot's token, starting the bot locally re-registers that bot's commands and logs in as it. Prefer a separate test application.
- `data/michibot.sqlite` is git-ignored and created on first run. Delete it to start with an empty database.
- `POST /play` makes the bot leave after the sound, which also ends a `/join` session in that guild.
