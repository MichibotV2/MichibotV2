import { commands, findCommand } from "../src/discord/commands";

// The database model is imported by /create; keep tests away from SQLite
jest.mock("../src/db", () => ({ User: {} }));

describe("slash command registry", () => {
  it("has unique command names", () => {
    const names = commands.map((command) => command.data.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(commands.map((command) => [command.data.name, command]))(
    "/%s has a valid definition for Discord",
    (_name, command) => {
      // toJSON() throws if the builder is invalid (e.g. missing description)
      expect(() => command.data.toJSON()).not.toThrow();
      expect(typeof command.execute).toBe("function");
    },
  );

  it("finds commands by name", () => {
    expect(findCommand("ping")?.data.name).toBe("ping");
    expect(findCommand("does-not-exist")).toBeUndefined();
  });

  it("no longer includes text-to-speech", () => {
    expect(findCommand("talk")).toBeUndefined();
  });
});
