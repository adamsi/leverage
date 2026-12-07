"use server";
import { z } from "zod";
import { getI18n } from "@/i18n/server";
import { accessRequestsOverLimit, saveAccessRequest } from "../stores/access";
import { fail, ok, type ActionResult } from "./result";

const blankToNull = (v: string) => v || null;
const Input = z
  .object({
    email: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(200)]).transform(blankToNull),
    phone: z.string().trim().max(40).transform(blankToNull),
    trap: z.string().max(200), // hidden field that people leave empty and form-filling robots do not
  })
  .refine((v) => v.email || v.phone);

/** Early-access request from the landing page: an email or a phone number. Open to everyone, so it needs no sign-in. */
export async function requestAccessAction(input: z.input<typeof Input>): Promise<ActionResult> {
  const p = Input.safeParse(input);
  if (!p.success) return fail("access_invalid", "Leave a valid email or a phone number so we can reach you.");
  const { trap, ...request } = p.data;
  if (trap) return ok(null);
  if (await accessRequestsOverLimit()) return fail("access_busy", "Too many requests right now. Please try again in a minute.");
  const { locale } = await getI18n();
  await saveAccessRequest({ ...request, locale });
  console.log(JSON.stringify({ event: "access_request", locale }));
  return ok(null);
}
