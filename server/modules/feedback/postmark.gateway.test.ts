import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendBatch } from "./postmark.gateway";

const ORIGINAL_ENV = { ...process.env };

function jsonResponse(body: unknown, ok = true) {
  return {
    ok,
    status: ok ? 200 : 500,
    statusText: "Internal Server Error",
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response;
}

describe("sendBatch", () => {
  beforeEach(() => {
    process.env.POSTMARK_SERVER_TOKEN = "test-token";
    process.env.POSTMARK_FROM_EMAIL = "info@insbaixcamp.org";
    process.env.POSTMARK_FROM_NAME = "Institut Baix Camp";
    process.env.POSTMARK_MESSAGE_STREAM = "outbound";
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.unstubAllGlobals();
  });

  it("returns an empty array without calling fetch when there are no messages", async () => {
    const result = await sendBatch([]);
    expect(result).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends the correct request shape (From/ReplyTo/Bcc/MessageStream/token header)", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse([{ ErrorCode: 0, Message: "OK", MessageID: "pm-1" }]),
    );

    await sendBatch([
      { studentId: "s1", to: "aina@example.com", bcc: "tutor@example.com", subject: "Hola", textBody: "Cos" },
    ]);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.postmarkapp.com/email/batch",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "X-Postmark-Server-Token": "test-token" }),
      }),
    );
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body).toEqual([
      {
        From: "Institut Baix Camp <info@insbaixcamp.org>",
        To: "aina@example.com",
        Bcc: "tutor@example.com",
        ReplyTo: "info@insbaixcamp.org",
        Subject: "Hola",
        TextBody: "Cos",
        MessageStream: "outbound",
      },
    ]);
  });

  it("maps a per-message success to ok:true with the Postmark id", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse([{ ErrorCode: 0, Message: "OK", MessageID: "pm-1" }]),
    );

    const result = await sendBatch([
      { studentId: "s1", to: "aina@example.com", bcc: "tutor@example.com", subject: "Hola", textBody: "Cos" },
    ]);

    expect(result).toEqual([{ studentId: "s1", ok: true, postmarkId: "pm-1" }]);
  });

  it("maps a per-message failure to ok:false without affecting the others", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse([
        { ErrorCode: 0, Message: "OK", MessageID: "pm-1" },
        { ErrorCode: 300, Message: "Invalid email address" },
      ]),
    );

    const result = await sendBatch([
      { studentId: "s1", to: "aina@example.com", bcc: "tutor@example.com", subject: "Hola", textBody: "Cos" },
      { studentId: "s2", to: "bad", bcc: "tutor@example.com", subject: "Hola", textBody: "Cos" },
    ]);

    expect(result).toEqual([
      { studentId: "s1", ok: true, postmarkId: "pm-1" },
      { studentId: "s2", ok: false, error: "Invalid email address" },
    ]);
  });

  it("marks every message as failed when the HTTP call itself fails", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse("Unauthorized", false));

    const result = await sendBatch([
      { studentId: "s1", to: "aina@example.com", bcc: "tutor@example.com", subject: "Hola", textBody: "Cos" },
    ]);

    expect(result).toEqual([{ studentId: "s1", ok: false, error: '"Unauthorized"' }]);
  });
});
