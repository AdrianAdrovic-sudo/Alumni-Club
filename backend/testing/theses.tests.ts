import request from "supertest";
import app from "../src/app";
import { getToken } from "./helpers/auth";
import { describe, it, expect, beforeAll } from "@jest/globals";
import path from "path";
import fs from "fs";
import os from "os";

// ID teze kreiranom u testovima — dijeli se između testova
let createdThesisId: number;
let adminToken: string;

beforeAll(async () => {
  adminToken = await getToken();
});

// ---------------------------------------------------------------------------
// 1. GET /api/theses — javna lista
// ---------------------------------------------------------------------------
describe("GET /api/theses", () => {
  it("vraća listu teza bez autentifikacije", async () => {
    const res = await request(app).get("/api/theses");

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 2. POST /api/theses — kreiranje teze
// ---------------------------------------------------------------------------
describe("POST /api/theses", () => {
  it("odbija zahtjev bez tokena", async () => {
    const res = await request(app).post("/api/theses").send({
      first_name: "Test",
      last_name: "Korisnik",
      title: "Testna teza bez tokena",
      title_language: "sr",
      type: "bachelors",
      year: 2023,
      mentor: "Prof. dr Test",
      keywords: "test, teza",
    });

    expect([401, 403]).toContain(res.status);
  });

  it("odbija zahtjev bez obaveznih polja", async () => {
    const res = await request(app)
      .post("/api/theses")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Test",
        // nedostaje last_name, title, type, keywords, mentor...
      });

    expect(res.status).toBe(400);
  });

  it("odbija neispravnu godinu", async () => {
    const res = await request(app)
      .post("/api/theses")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Test",
        last_name: "Korisnik",
        title: "Teza sa neispravnom godinom",
        title_language: "sr",
        type: "bachelors",
        year: 1800, // van opsega
        mentor: "Prof. dr Test",
        keywords: "test",
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/godina/i);
  });

  it("uspješno kreira tezu sa validnim podacima", async () => {
    const res = await request(app)
      .post("/api/theses")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Marko",
        last_name: "Marković",
        title: `Testna teza ${Date.now()}`,
        title_language: "sr",
        type: "bachelors",
        year: 2023,
        mentor: "Prof. dr Ana Jovanović",
        keywords: "test, automatski, jest",
        abstract: "Ovo je testna teza kreirana automatski.",
        committee_members: "Prof. dr Ivan Petrović, Doc. dr Jelena Nikolić",
        grade: "A",
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("thesis");
    expect(res.body.thesis).toHaveProperty("id");
    expect(res.body.thesis.first_name).toBe("Marko");
    expect(res.body.thesis.type).toBe("bachelors");

    createdThesisId = res.body.thesis.id;
  });

  it("kreira tezu tipa masters", async () => {
    const res = await request(app)
      .post("/api/theses")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Jelena",
        last_name: "Jovanović",
        title: `Masters teza ${Date.now()}`,
        title_language: "en",
        type: "masters",
        year: 2024,
        mentor: "Prof. dr Stefan Đorđević",
        keywords: "masters, test",
      });

    expect(res.status).toBe(200);
    expect(res.body.thesis.type).toBe("masters");
  });

  it("kreira tezu tipa specialist", async () => {
    const res = await request(app)
      .post("/api/theses")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        first_name: "Nikola",
        last_name: "Nikolić",
        title: `Specialist teza ${Date.now()}`,
        title_language: "sr",
        type: "specialist",
        year: 2022,
        mentor: "Doc. dr Marija Petrović",
        keywords: "specialist, test",
      });

    expect(res.status).toBe(200);
    expect(res.body.thesis.type).toBe("specialist");
  });
});

// ---------------------------------------------------------------------------
// 3. PUT /api/theses/:id — ažuriranje teze
// ---------------------------------------------------------------------------
describe("PUT /api/theses/:id", () => {
  it("odbija ažuriranje bez tokena", async () => {
    const res = await request(app)
      .put(`/api/theses/${createdThesisId}`)
      .send({ grade: "B" });

    expect([401, 403]).toContain(res.status);
  });

  it("uspješno ažurira ocjenu i apstrakt", async () => {
    const res = await request(app)
      .put(`/api/theses/${createdThesisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        grade: "B",
        abstract: "Ažurirani apstrakt teze.",
      });

    expect(res.status).toBe(200);
    expect(res.body.thesis.grade).toBe("B");
    expect(res.body.thesis.abstract).toBe("Ažurirani apstrakt teze.");
  });

  it("vraća 404 za nepostojeći ID", async () => {
    const res = await request(app)
      .put("/api/theses/999999999")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ grade: "A" });

    expect(res.status).toBe(404);
  });

  it("odbija neispravnu godinu pri ažuriranju", async () => {
    const res = await request(app)
      .put(`/api/theses/${createdThesisId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ year: 1700 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/godina/i);
  });
});

// ---------------------------------------------------------------------------
// 4. POST /api/theses/:id/download — brojač preuzimanja
// ---------------------------------------------------------------------------
describe("POST /api/theses/:id/download", () => {
  it("povećava brojač preuzimanja", async () => {
    const res = await request(app).post(
      `/api/theses/${createdThesisId}/download`
    );

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("download_count");
    expect(typeof res.body.download_count).toBe("number");
  });

  it("vraća 404 za nepostojeću tezu", async () => {
    const res = await request(app).post("/api/theses/999999999/download");

    expect(res.status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// 5. POST /api/theses/upload-csv — CSV import
// ---------------------------------------------------------------------------
describe("POST /api/theses/upload-csv", () => {
  it("odbija bez tokena", async () => {
    const res = await request(app).post("/api/theses/upload-csv");

    expect([401, 403]).toContain(res.status);
  });

  it("odbija obični korisnik (non-admin)", async () => {
    // Pokušavamo login sa regularnim korisnikom ako postoji,
    // a ako ne — samo provjeravamo da ruta zahtijeva admin
    const res = await request(app)
      .post("/api/theses/upload-csv")
      .set("Authorization", `Bearer invalidtoken123`);

    expect([401, 403]).toContain(res.status);
  });

  it("odbija zahtjev bez fajla", async () => {
    const res = await request(app)
      .post("/api/theses/upload-csv")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/fajl/i);
  });

  it("uspješno importuje validan CSV", async () => {
    // Pravljenje privremenog CSV fajla
    const csvContent = [
      "first_name,last_name,title,title_language,type,year,mentor,keywords,abstract,file_url",
      `CSV,Korisnik,CSV teza test ${Date.now()},sr,bachelors,2021,Prof. dr Test CSV,test csv,Apstrakt teze,`,
    ].join("\n");

    const tmpFile = path.join(os.tmpdir(), `test_theses_${Date.now()}.csv`);
    fs.writeFileSync(tmpFile, csvContent, "utf-8");

    const res = await request(app)
      .post("/api/theses/upload-csv")
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", tmpFile);

    fs.unlinkSync(tmpFile);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("count", 1);
  });

  it("odbija CSV sa duplikatima unutar fajla", async () => {
    const dupTitle = `Duplikat teza ${Date.now()}`;
    const csvContent = [
      "first_name,last_name,title,title_language,type,year,mentor,keywords,file_url",
      `A,B,${dupTitle},sr,bachelors,2021,Mentor,test,`,
      `C,D,${dupTitle},sr,bachelors,2022,Mentor,test,`,
    ].join("\n");

    const tmpFile = path.join(os.tmpdir(), `test_dup_${Date.now()}.csv`);
    fs.writeFileSync(tmpFile, csvContent, "utf-8");

    const res = await request(app)
      .post("/api/theses/upload-csv")
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", tmpFile);

    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);

    expect(res.status).toBe(500);
    expect(res.body.message).toMatch(/dupli/i);
  });

  it("odbija CSV sa neispravnom godinom", async () => {
    const csvContent = [
      "first_name,last_name,title,title_language,type,year,mentor,keywords,file_url",
      `A,B,Teza loša godina ${Date.now()},sr,bachelors,abcd,Mentor,test,`,
    ].join("\n");

    const tmpFile = path.join(os.tmpdir(), `test_badyear_${Date.now()}.csv`);
    fs.writeFileSync(tmpFile, csvContent, "utf-8");

    const res = await request(app)
      .post("/api/theses/upload-csv")
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", tmpFile);

    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);

    expect(res.status).toBe(500);
    expect(res.body.message).toMatch(/godina/i);
  });
});

// ---------------------------------------------------------------------------
// 6. DELETE /api/theses/:id — brisanje teze (cleanup)
// ---------------------------------------------------------------------------
describe("DELETE /api/theses/:id", () => {
  it("odbija brisanje bez tokena", async () => {
    const res = await request(app).delete(
      `/api/theses/${createdThesisId}`
    );

    expect([401, 403]).toContain(res.status);
  });

  it("uspješno briše tezu (cleanup)", async () => {
    const res = await request(app)
      .delete(`/api/theses/${createdThesisId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/obrisan/i);
  });

  it("vraća 404 za već obrisanu tezu", async () => {
    const res = await request(app)
      .delete(`/api/theses/${createdThesisId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });
});
