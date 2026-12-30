import { createApp } from "../src/app.js";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const app = createApp();

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  await app(req, res);
}

export const config = { maxDuration: 30 };
