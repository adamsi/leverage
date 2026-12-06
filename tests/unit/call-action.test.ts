import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callAction } from "@/components/call-action";

describe("callAction", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("retries a dropped connection and returns the answer once it gets through", async () => {
    const action = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue({ ok: true, data: 7 });
    const onRetry = vi.fn();
    const res = callAction(action, onRetry);
    await vi.runAllTimersAsync();
    expect(await res).toEqual({ ok: true, data: 7 });
    expect(action).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("gives up after three tries with a normal failed result, never an exception", async () => {
    const action = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const res = callAction(action);
    await vi.runAllTimersAsync();
    expect(await res).toMatchObject({ ok: false, error: { code: "network" } });
    expect(action).toHaveBeenCalledTimes(3);
  });

  it("does not repeat an action the server answered, or one that failed for another reason", async () => {
    const refused = vi.fn().mockResolvedValue({ ok: false, error: { code: "forbidden", message: "no" } });
    expect(await callAction(refused)).toMatchObject({ ok: false, error: { code: "forbidden" } });
    expect(refused).toHaveBeenCalledTimes(1);

    const broken = vi.fn().mockRejectedValue(new Error("server exploded"));
    expect(await callAction(broken)).toMatchObject({ ok: false, error: { code: "unexpected" } });
    expect(broken).toHaveBeenCalledTimes(1);
  });
});
