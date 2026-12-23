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
  it("defaults priority to medium when not provided", async () => {
    const res = await request(createApp()).post("/tasks").send({ title: "Priority test" });
    expect(res.status).toBe(201);
    expect(res.body.priority).toBe("medium");
  });
});
