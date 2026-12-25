import request from "supertest";
import { describe, expect, it, vi } from "vitest";

const update = vi.fn();

vi.mock("../src/db.js", () => ({
  prisma: {
    task: {
      update: (args: unknown) => update(args),
    },
    $queryRaw: vi.fn(),
  },
}));

const { createApp } = await import("../src/app.js");

describe("PATCH /tasks/:id", () => {
  it("rejects an invalid id", async () => {
    const res = await request(createApp()).patch("/tasks/abc").send({ done: true });
    expect(res.status).toBe(400);
  });

  it("does not write done when the body only contains priority", async () => {
    update.mockResolvedValue({ id: 1, title: "t", done: true, priority: "high" });
    const res = await request(createApp()).patch("/tasks/1").send({ priority: "high" });
    expect(res.status).toBe(200);
    expect(res.body.done).toBe(true);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1 }, data: { priority: "high" } })
    );
  });

  it("writes done only when it is a boolean in the body", async () => {
    update.mockResolvedValue({ id: 1, title: "t", done: false, priority: "medium" });
    const res = await request(createApp()).patch("/tasks/1").send({ done: false });
    expect(res.status).toBe(200);
    expect(res.body.done).toBe(false);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1 }, data: { done: false } })
    );
  });
});
