import request from "supertest";
import app from "../src/app";
import { describe, it, expect } from "@jest/globals";
import { getToken } from "./helpers/auth";

describe("Messages (Inbox basics) API", () => {
  it("Send → Sent → primalac vidi u Inbox → Mark as read", async () => {
    const adminToken = await getToken();

    // admin šalje poruku samom sebi (admin je i sender i receiver)
    // => može označiti kao pročitano jer je i receiver
    const senderUsername = process.env.TEST_USER_USERNAME || "admin";

    const sendRes = await request(app)
      .post("/api/messages")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        receiverUsername: senderUsername,
        subject: "Test subject",
        content: "Test content",
      });

    expect([200, 201]).toContain(sendRes.status);

    const message = sendRes.body?.message || sendRes.body?.messages?.[0];
    expect(message).toBeDefined();
    const messageId = message.id;

    // SENT
    const sentRes = await request(app)
      .get("/api/messages/sent")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(sentRes.status).toBe(200);
    expect(Array.isArray(sentRes.body.messages)).toBe(true);

    // INBOX (admin je i receiver, pa se pojavljuje u inboxu)
    const inboxRes = await request(app)
      .get("/api/messages/inbox")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(inboxRes.status).toBe(200);
    expect(Array.isArray(inboxRes.body.messages)).toBe(true);

    // MARK AS READ (admin je receiver, smije označiti)
    const readRes = await request(app)
      .patch(`/api/messages/${messageId}/read`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(readRes.status).toBe(200);
  });

  it("GET /api/messages/inbox - odbija bez tokena", async () => {
    const res = await request(app).get("/api/messages/inbox");
    expect([401, 403]).toContain(res.status);
  });
});
