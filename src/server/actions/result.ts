export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } };
export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (code: string, message: string): ActionResult<never> => ({ ok: false, error: { code, message } });
/** Returned when the member's role does not allow the action. */
export const FORBIDDEN = fail("forbidden", "You don't have permission to do that.");
export const TOO_MANY = fail("too_many", "Too many runs in a short time. Wait a minute and try again.");
