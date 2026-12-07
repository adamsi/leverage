"use server";
import { z } from "zod";
import { getI18n } from "@/i18n/server";
import { accessRequestsOverLimit, saveAccessRequest } from "../stores/access";
import { fail, ok, type ActionResult } from "./result";

const optional = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const Input = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  company: z.string().trim().min(1).max(160),
  website: optional(200),
  phone: optional(40),
  trap: z.string().max(200), // hidden field that people leave empty and form-filling robots do not
});

/** Early-access request from the landing page. Open to everyone, so it needs no sign-in. */
export async function requestAccessAction(input: z.input<typeof Input>): Promise<ActionResult> {
  const p = Input.safeParse(input);
  if (!p.success) return fail("access_invalid", "Please fill in your name, a valid email and your business name.");
  const { trap, ...request } = p.data;
  if (trap) return ok(null);
  if (await accessRequestsOverLimit()) return fail("access_busy", "Too many requests right now. Please try again in a minute.");
  const { locale } = await getI18n();
  await saveAccessRequest({ ...request, locale });
  console.log(JSON.stringify({ event: "access_request", locale }));
  return ok(null);
}
