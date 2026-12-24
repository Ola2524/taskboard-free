import cors from "cors";
import express, { type Request, type Response } from "express";
import { prisma } from "./db.js";

export function createApp() {
  const app = express();
  const origins = (process.env.CORS_ORIGIN ?? "http://localhost:5173").split(",").map((o) => o.trim());
  app.use(cors({ origin: origins }));
  app.use(express.json());

  // Liveness: never touches the database.
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  // Readiness: proves the database is reachable.
  app.get("/health/db", async (_req: Request, res: Response) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "unavailable" });
    }
  });

  app.get("/tasks", async (_req: Request, res: Response) => {
    const tasks = await prisma.task.findMany({ orderBy: { createdAt: "desc" } });
    res.json(tasks);
  });

  app.post("/tasks", async (req: Request, res: Response) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title) {
      res.status(400).json({ error: "title is required" });
      return;
    }
    const priority = typeof req.body?.priority === "string" && req.body.priority.trim() ? req.body.priority.trim() : "medium";
    const task = await prisma.task.create({ data: { title, priority } });
    res.status(201).json(task);
  });

  app.patch("/tasks/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: "invalid id" });
      return;
    }
    const data: { done?: boolean; priority?: string } = {};
    if (typeof req.body?.done === "boolean") data.done = req.body.done;
    const priority = typeof req.body?.priority === "string" && req.body.priority.trim() ? req.body.priority.trim() : undefined;
    if (priority) data.priority = priority;
    if (Object.keys(data).length === 0) {
      res.status(400).json({ error: "no fields to update" });
      return;
    }
    try {
      const task = await prisma.task.update({ where: { id }, data });
      res.json(task);
    } catch {
      res.status(404).json({ error: "task not found" });
    }
  });

  return app;
}
