import { createHash, timingSafeEqual } from "crypto";
import { RequestHandler } from "express";

// Hashing both sides gives equal-length buffers, which timingSafeEqual requires
const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Only lets through requests that carry `Authorization: Bearer <secret>`.
 * The only caller is the dashboard's server, never a browser.
 */
export const requireApiKey =
  (secret: string): RequestHandler =>
  (req, res, next) => {
    const header = req.get("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";

    if (!secret || !token || !timingSafeEqual(digest(token), digest(secret))) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    next();
  };
