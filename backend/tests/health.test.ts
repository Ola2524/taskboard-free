import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

// In-memory fake prisma so the suite runs without DATABASE_URL / a live database.
vi.mock("../src/db.js", () => {
  type FakeTask = { id: number; title: string; done: boolean; priority: string; createdAt: string };
  const tasks: FakeTask[] = [];
  let nextId = 1;
  const prisma = {
    task: {
      create: async ({ data }: { data: { title: string; priority?: string } }) => {
        const task: FakeTask = {
          id: nextId++,
          title: data.title,
          done: false,
          priority: data.priority ?? "medium",
          createdAt: new Date().toISOString(),
        };
        tasks.push(task);
        return task;
      },
      findMany: async () => [...tasks],
      update: async ({ where, data }: { where: { id: number }; data: Partial<FakeTask> }) => {
        const task = tasks.find((t) => t.id === where.id);
        if (!task) throw new Error("Record to update not found");
        Object.assign(task, data);
        return task;
      },
    },
    $queryRaw: async () => [],
  };
  return { prisma };
});

import { createApp } from "../src/app.js";

describe("GET /health", () => {
  it("returns ok without a database", async () => {
    const res = await request(createApp()).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("POST /tasks", () => {
  it("rejects an empty title before touching the database", async () => {
    const res = await request(createApp()).post("/tasks").send({ title: "  " });
    expect(res.status).toBe(400);
  });
});

describe("POST /tasks priority", () => {
  it("accepts a priority value and returns it", async () => {
    const res = await request(createApp()).post("/tasks").send({ title: "Test task", priority: "high" });
    expect(res.status).toBe(201);
    expect(res.body.priority).toBe("high");
  });

  it("defaults the priority to medium when omitted", async () => {
    const res = await request(createApp()).post("/tasks").send({ title: "Test task" });
    expect(res.status).toBe(201);
    expect(res.body.priority).toBe("medium");
  });
});
