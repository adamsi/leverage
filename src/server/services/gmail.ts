import "server-only";
import { clerkClient } from "@clerk/nextjs/server";

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

/** Gmail is opt-in: it needs custom Google OAuth credentials in Clerk with the gmail.readonly scope. */
export const gmailConfigured = () => process.env.NEXT_PUBLIC_GMAIL_ENABLED === "1";

export interface GmailAttachment {
  messageId: string;
  attachmentId: string;
  fileName: string;
  subject: string;
  from: string;
  date: string;
  size: number;
}

/** The user's Google access token via Clerk, only if it carries the Gmail read scope. */
export async function googleToken(clerkUserId: string): Promise<string | null> {
  const client = await clerkClient();
  const res = await client.users.getUserOauthAccessToken(clerkUserId, "google");
  const tok = res.data.find((t) => t.scopes?.includes(GMAIL_SCOPE)) ?? null;
  return tok?.token ?? null;
}

async function gmail<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Gmail API ${res.status}`);
  return res.json() as Promise<T>;
}

interface Part {
  filename?: string;
  body?: { attachmentId?: string; size?: number };
  parts?: Part[];
}

/** Recent emails with CSV/XLSX attachments (invoices, reports, exports). */
export async function listAttachments(token: string): Promise<GmailAttachment[]> {
  const q = encodeURIComponent("has:attachment (filename:csv OR filename:xlsx) newer_than:1y");
  const list = await gmail<{ messages?: { id: string }[] }>(token, `messages?maxResults=15&q=${q}`);
  const messages = await Promise.all(
    (list.messages ?? []).map((m) =>
      gmail<{ id: string; payload: Part & { headers: { name: string; value: string }[] } }>(token, `messages/${m.id}?format=full`),
    ),
  );
  return messages.flatMap((m) => {
    const h = (n: string) => m.payload.headers.find((x) => x.name.toLowerCase() === n)?.value ?? "";
    const parts: Part[] = [];
    const walk = (p: Part) => {
      if (p.filename && p.body?.attachmentId && /\.(csv|xlsx)$/i.test(p.filename)) parts.push(p);
      p.parts?.forEach(walk);
    };
    walk(m.payload);
    return parts.map((p) => ({
      messageId: m.id,
      attachmentId: p.body!.attachmentId!,
      fileName: p.filename!,
      subject: h("subject"),
      from: h("from"),
      date: h("date"),
      size: p.body?.size ?? 0,
    }));
  });
}

export async function fetchAttachment(token: string, messageId: string, attachmentId: string): Promise<Buffer> {
  const data = await gmail<{ data: string }>(token, `messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`);
  return Buffer.from(data.data, "base64url");
}
