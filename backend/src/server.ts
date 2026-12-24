import { createApp } from "./app.js";

const app = createApp();

// Vercel serverless entrypoint.
export default function handler(req: unknown, res: unknown) {
  return app(req as never, res as never);
}

// Standalone server (Docker / local dev): listen only when run directly,
// not when imported by the Vercel runtime.
if (process.env.VERCEL !== "1" && process.env.NODE_ENV !== "test") {
  const port = Number(process.env.PORT ?? 4000);
  app.listen(port, "0.0.0.0", () => {
    console.log(`API listening on port ${port}`);
  });
}
