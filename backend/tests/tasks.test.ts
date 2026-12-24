import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/db.js", () => ({
  prisma: {
    task: {
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from "../src/db.js";
import { createApp } from "../src/app.js";

const mockedPrisma = vi.mocked(prisma, true);

describe("PATCH /tasks/:id", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps done when only priority is sent", async () => {
    const created = { id: 1, title: "task", done: true, priority: "medium", createdAt: new Date() };
    vi.mocked(mockedPrisma.task.create).mockResolvedValue(created);
    const createRes = await request(createApp()).post("/tasks").send({ title: "task" });
    expect(createRes.status).toBe(201);
    expect(createRes.body.done).toBe(true);

    vi.mocked(mockedPrisma.task.update).mockResolvedValue({ ...created, priority: "high" });
    const patchRes = await request(createApp()).patch("/tasks/1").send({ priority: "high" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.done).toBe(true);
    expect(patchRes.body.priority).toBe("high");
    expect(mockedPrisma.task.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { priority: "high" },
    });
  });

  it("returns 400 when no updatable fields are present", async () => {
    const res = await request(createApp()).patch("/tasks/1").send({ title: "ignored" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("no fields to update");
    expect(mockedPrisma.task.update).not.toHaveBeenCalled();
  });
});
