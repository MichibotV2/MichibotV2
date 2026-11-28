import { ChatInputCommandInteraction, MessageFlags } from "discord.js";
import { getMemberVoiceChannel, reply } from "../src/discord/interactions";

const makeInteraction = (overrides: Record<string, unknown> = {}) =>
  ({
    replied: false,
    deferred: false,
    reply: jest.fn().mockResolvedValue(undefined),
    editReply: jest.fn().mockResolvedValue(undefined),
    member: { voice: { channel: null } },
    ...overrides,
  }) as unknown as ChatInputCommandInteraction & {
    reply: jest.Mock;
    editReply: jest.Mock;
  };

describe("getMemberVoiceChannel", () => {
  it("returns the caller's voice channel, or null", () => {
    expect(getMemberVoiceChannel(makeInteraction())).toBeNull();

    const channel = { id: "1" };
    expect(
      getMemberVoiceChannel(
        makeInteraction({ member: { voice: { channel } } }),
      ),
    ).toBe(channel);
  });
});

describe("reply", () => {
  it("sends the first reply, ephemeral when asked", async () => {
    const interaction = makeInteraction();
    await reply(interaction, "hi", true);
    expect(interaction.reply).toHaveBeenCalledWith({
      content: "hi",
      flags: MessageFlags.Ephemeral,
    });
    expect(interaction.editReply).not.toHaveBeenCalled();
  });

  it("edits the reply once one has been sent", async () => {
    const interaction = makeInteraction({ replied: true });
    await reply(interaction, "update");
    expect(interaction.editReply).toHaveBeenCalledWith({ content: "update" });
    expect(interaction.reply).not.toHaveBeenCalled();
  });

  it("logs instead of throwing when Discord rejects the reply", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const interaction = makeInteraction({
      reply: jest.fn().mockRejectedValue(new Error("Unknown interaction")),
    });
    await expect(reply(interaction, "hi")).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
  });
});
