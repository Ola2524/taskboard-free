import { createApp } from "./app.js";

const app = createApp();

// Vercel serverless export — Vercel's @vercel/node runtime calls this handler.
export default app;

// Local development: start the server when run directly (not imported by Vercel).
if (process.env.NODE_ENV !== "production") {
  const port = Number(process.env.PORT ?? 4000);
  app.listen(port, "0.0.0.0", () => {
    console.log(`taskboard-backend listening on :${port}`);
  });
}
