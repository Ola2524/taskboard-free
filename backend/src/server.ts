import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 4000);

export default createApp();

if (!process.env.VERCEL) {
  createApp().listen(port, "0.0.0.0", () => {
    console.log(`taskboard-backend listening on :${port}`);
  });
}
