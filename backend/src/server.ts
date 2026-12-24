import { createApp } from "./app.js";

const app = createApp();

export default app;

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 4000);
  app.listen(port, "0.0.0.0", () => {
    console.log(`taskboard-backend listening on :${port}`);
  });
}
