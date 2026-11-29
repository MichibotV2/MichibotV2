import { Router } from "express";
import { listSounds } from "../../voice";

/** Route that lists the available sound files. */
export const soundsRouter = () => {
  const router = Router();

  /** File names of the playable sounds, e.g. ["meow.mp3", ...] */
  router.get("/", async (_req, res) => {
    try {
      res.json(await listSounds());
    } catch (error) {
      console.error("Error reading sounds:", error);
      res.status(500).json({ error: "Error reading sounds" });
    }
  });

  return router;
};
