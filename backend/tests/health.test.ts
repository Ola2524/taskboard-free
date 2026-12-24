import request from "supertest";
import { describe, expect, it } from "vitest";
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
  it("rejects an empty title even when priority is provided", async () => {
    const res = await request(createApp()).post("/tasks").send({ title: "  ", priority: 5 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "title is required" });
  });
});

describe("PATCH /tasks/:id priority validation", () => {
  it("rejects a non-integer priority before touching the database", async () => {
    const res = await request(createApp()).patch("/tasks/1").send({ priority: "high" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "priority must be an integer" });
  });

  it("rejects an empty patch body", async () => {
    const res = await request(createApp()).patch("/tasks/1").send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "nothing to update" });
  });
});
