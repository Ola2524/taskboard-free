import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createApp } from "../backend/src/app.js";

/** Express 5's Router type does not declare `handle`; it exists at runtime. */
interface ExpressRouterLike {
  handle(req: unknown, res: unknown): unknown;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const app = createApp() as unknown as ExpressRouterLike;
    await app.handle(req as never, res as never);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal server error" });
  }
}
