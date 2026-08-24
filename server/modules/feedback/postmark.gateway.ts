// Isolates Postmark's batch send API behind a small domain-shaped function so
// the rest of the feedback module never sees Postmark's request/response
// shape — this is the only file that does, and the only one mocked in tests
// that exercise sending. Uses the platform `fetch`, not the `postmark` npm
// SDK: one HTTP call doesn't warrant a new dependency (this project already
// favors minimal dependencies — plain `pg`, no ORM).

const POSTMARK_BATCH_URL = "https://api.postmarkapp.com/email/batch";

export interface FeedbackMessage {
  studentId: string;
  to: string;
  bcc: string;
  subject: string;
  textBody: string;
}

export interface SendResult {
  studentId: string;
  ok: boolean;
  postmarkId?: string;
  error?: string;
}

interface PostmarkResponseEntry {
  ErrorCode: number;
  Message: string;
  MessageID?: string;
}

/**
 * Sends one message per entry via Postmark's batch endpoint. Returns one
 * result per input message, in the same order, associated back to its
 * `studentId` — a failure for one message never affects the others.
 */
export async function sendBatch(messages: FeedbackMessage[]): Promise<SendResult[]> {
  if (messages.length === 0) return [];

  const token = process.env.POSTMARK_SERVER_TOKEN;
  const fromEmail = process.env.POSTMARK_FROM_EMAIL ?? "info@insbaixcamp.org";
  const fromName = process.env.POSTMARK_FROM_NAME;
  const messageStream = process.env.POSTMARK_MESSAGE_STREAM ?? "outbound";
  const from = fromName ? `${fromName} <${fromEmail}>` : fromEmail;

  const response = await fetch(POSTMARK_BATCH_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Postmark-Server-Token": token ?? "",
    },
    body: JSON.stringify(
      messages.map((m) => ({
        From: from,
        To: m.to,
        Bcc: m.bcc,
        ReplyTo: fromEmail,
        Subject: m.subject,
        TextBody: m.textBody,
        MessageStream: messageStream,
      })),
    ),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => response.statusText);
    return messages.map((m) => ({ studentId: m.studentId, ok: false, error: text }));
  }

  const body: PostmarkResponseEntry[] = await response.json();

  return messages.map((m, i) => {
    const entry = body[i];
    if (!entry || entry.ErrorCode !== 0) {
      return { studentId: m.studentId, ok: false, error: entry?.Message ?? "Resposta inesperada de Postmark." };
    }
    return { studentId: m.studentId, ok: true, postmarkId: entry.MessageID };
  });
}
