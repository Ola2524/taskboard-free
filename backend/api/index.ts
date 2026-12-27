import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";
import type { Request, Response } from "express";

export default async function handler(req: Request, res: Response) {
  const app = createApp();
  app(req, res, (err: unknown) => {
    if (err) {
      res.status(500).json({ error: "internal error" });
    } else {
      res.status(404).json({ error: "not found" });
    }
  });
}
