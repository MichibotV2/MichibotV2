import { ButtonInteraction } from "discord.js";
import { findButtonHandler } from "../src/discord/buttons";
import { handleSoundButton } from "../src/discord/buttons/sound";
import {
  buildSoundboard,
  MAX_SOUND_BUTTONS,
} from "../src/discord/commands/soundboard";
import { connectToChannel, playSound } from "../src/voice";

jest.mock("../src/db", () => ({ User: {} }));
jest.mock("../src/voice", () => ({
  listSounds: jest.fn(),
  isKnownSound: jest.fn(async (name: string) => name === "meow.mp3"),
  connectToChannel: jest.fn(() => "connection"),
  playSound: jest.fn(),
  startInactivityMonitor: jest.fn(),
}));

const makeButton = (customId: string, channel: unknown = null) =>
  ({
    customId,
    replied: false,
    deferred: false,
    reply: jest.fn().mockResolvedValue(undefined),
    member: { voice: { channel } },
  }) as unknown as ButtonInteraction & { reply: jest.Mock };

describe("buildSoundboard", () => {
  it("makes one button per sound with a label and a customId", () => {
    const { rows, shown, total } = buildSoundboard(["meow.mp3", "purr.wav"]);
    const buttons = rows.flatMap((row) => row.toJSON().components) as {
      label: string;
      custom_id: string;
    }[];
    expect(buttons.map((b) => b.label)).toEqual(["meow", "purr"]);
    expect(buttons.map((b) => b.custom_id)).toEqual([
      "sound:meow.mp3",
      "sound:purr.wav",
    ]);
    expect([shown, total]).toEqual([2, 2]);
  });

  it("shows at most 25 buttons in rows of 5", () => {
    const sounds = Array.from({ length: 30 }, (_, i) => `s${i}.mp3`);
    const { rows, shown, total } = buildSoundboard(sounds);
    expect(shown).toBe(MAX_SOUND_BUTTONS);
    expect(total).toBe(30);
    expect(rows).toHaveLength(5);
    expect(rows.every((row) => row.components.length === 5)).toBe(true);
  });

  it("returns no rows when there are no sounds", () => {
    expect(buildSoundboard([]).rows).toHaveLength(0);
  });
});

describe("handleSoundButton", () => {
  beforeEach(() => jest.clearAllMocks());

  it("rejects an unknown sound", async () => {
    const interaction = makeButton("sound:../.env", { id: "1" });
    await handleSoundButton(interaction);
    expect(playSound).not.toHaveBeenCalled();
    expect(interaction.reply).toHaveBeenCalledTimes(1);
  });

  it("asks users outside a voice channel to join one", async () => {
    const interaction = makeButton("sound:meow.mp3");
    await handleSoundButton(interaction);
    expect(interaction.reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Join a voice channel first" }),
    );
    expect(playSound).not.toHaveBeenCalled();
  });

  it("plays the sound in the clicker's channel, then leaves", async () => {
    const channel = { id: "1" };
    await handleSoundButton(makeButton("sound:meow.mp3", channel));
    expect(connectToChannel).toHaveBeenCalledWith(channel);
    expect(playSound).toHaveBeenCalledWith("connection", "meow.mp3", {
      disconnectAfter: true,
    });
  });
});

describe("button routing", () => {
  it("routes by customId prefix", () => {
    expect(findButtonHandler("sound:meow.mp3")?.prefix).toBe("sound:");
    expect(findButtonHandler("other:x")).toBeUndefined();
  });
});
