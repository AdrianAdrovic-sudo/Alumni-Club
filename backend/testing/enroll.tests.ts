import request from "supertest";
import app from "../src/app";
import { describe, it, expect } from "@jest/globals";

describe("Enroll API", () => {
  it("POST /api/enroll - uspešna prijava (public endpoint)", async () => {
    const email = `test.enroll.${Date.now()}@example.com`;

    const res = await request(app).post("/api/enroll").send({
      first_name: "Test",
      last_name: "User",
      email,
      enrollment_year: 2020,
      message: "Test prijava za Alumni Club.",
    });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("success", true);
  });

  it("POST /api/enroll - validacija (missing fields) treba da padne", async () => {
    const res = await request(app).post("/api/enroll").send({
      first_name: "Test",
      message: "Bez email-a i godine",
    });

    expect(res.status).toBe(400);
  });

  it("POST /api/enroll - dupli email se odbija", async () => {
    // Prva prijava
    const email = `dup.test.${Date.now()}@example.com`;
    await request(app).post("/api/enroll").send({
      first_name: "Dup",
      last_name: "Test",
      email,
      enrollment_year: 2020,
    });

    // Druga prijava sa istim emailom
    const res = await request(app).post("/api/enroll").send({
      first_name: "Dup",
      last_name: "Test",
      email,
      enrollment_year: 2021,
    });

    expect(res.status).toBe(409);
  });
});
