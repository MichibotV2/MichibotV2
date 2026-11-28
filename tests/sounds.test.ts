import { isKnownSound, listSounds } from "../src/voice/sounds";

describe("sounds", () => {
  it("lists only audio files from assets/", async () => {
    const sounds = await listSounds();
    expect(sounds).toContain("meow.mp3");
    for (const sound of sounds) {
      expect(sound).toMatch(/\.(mp3|wav|ogg)$/i);
    }
  });

  it("only accepts exact file names from assets/", async () => {
    await expect(isKnownSound("meow.mp3")).resolves.toBe(true);
    await expect(isKnownSound("../package.json")).resolves.toBe(false);
    await expect(isKnownSound("assets/meow.mp3")).resolves.toBe(false);
    await expect(isKnownSound(42)).resolves.toBe(false);
  });
});
