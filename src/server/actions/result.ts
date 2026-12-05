export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } };
export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (code: string, message: string): ActionResult<never> => ({ ok: false, error: { code, message } });
