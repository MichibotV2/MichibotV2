import { MessageFlags } from "discord.js";
import { buildInviteUrl, invite } from "../src/discord/commands/invite";

describe("/invite", () => {
  it("builds an invite URL with the bot scopes and voice permissions", () => {
    const url = new URL(buildInviteUrl("123"));
    expect(url.searchParams.get("client_id")).toBe("123");
    expect(url.searchParams.get("scope")).toBe("bot applications.commands");
    // ViewChannel + SendMessages + Connect + Speak
    expect(url.searchParams.get("permissions")).toBe("3148800");
  });

  it("greets the user with an ephemeral reply", async () => {
    const reply = jest.fn();
    await invite.execute({ user: { displayName: "Alvaro" }, reply } as never);
    const arg = reply.mock.calls[0][0];
    expect(arg.flags).toBe(MessageFlags.Ephemeral);
    expect(arg.content).toContain("Alvaro");
    expect(arg.content).toContain("discord.com/oauth2/authorize");
  });
});
