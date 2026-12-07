import "server-only";
import type { DataMode } from "@/domain/types";
import { db } from "../db";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

/** A chat belongs to one person in one business and one data mode; every query here names all three. */
export interface ChatOwner {
  orgId: string;
  userId: string;
  mode: DataMode;
}

/** The latest messages, oldest first. */
export async function listMessages(o: ChatOwner, limit: number): Promise<ChatMessage[]> {
  const rows = await db()<ChatMessage[]>`
    select id, role, content from chat_messages
    where org_id = ${o.orgId} and user_id = ${o.userId} and data_mode = ${o.mode}
    order by created_at desc, role limit ${limit}`;
  return rows.reverse();
}

export async function addMessage(o: ChatOwner, role: ChatMessage["role"], content: string) {
  await db()`insert into chat_messages (org_id, user_id, data_mode, role, content) values (${o.orgId}, ${o.userId}, ${o.mode}, ${role}, ${content})`;
}

export async function clearMessages(o: ChatOwner) {
  await db()`delete from chat_messages where org_id = ${o.orgId} and user_id = ${o.userId} and data_mode = ${o.mode}`;
}

/** Brake on the assistant: 20 questions a minute for the whole business. */
export async function chatOverLimit(orgId: string): Promise<boolean> {
  const [r] = await db()<{ over: boolean }[]>`
    select count(*) >= 20 as over from chat_messages where org_id = ${orgId} and role = 'user' and created_at > now() - interval '1 minute'`;
  return r.over;
}
