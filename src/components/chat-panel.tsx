"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { clearChatAction, loadChatAction, sendChatAction } from "@/server/actions/chat";
import { transitionAction } from "@/server/actions/opportunities";
import type { Proposal } from "@/server/services/chat";
import { useI18n } from "@/i18n/client";
import { ActionButton } from "./action-button";
import { callAction } from "./call-action";
import { actionError } from "./format";
import { Button, MoreDetails, cx } from "./ui";

interface Item {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Changes the assistant suggested in this answer; they live only in the open page. */
  proposals?: (Proposal & { done?: boolean })[];
}

/** The assistant: a button in the corner that opens a small chat about the business's findings. */
export function ChatPanel({ canAct }: { canAct: boolean }) {
  const { t } = useI18n();
  const c = t.app.chat;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null); // null until the history has loaded
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [items, pending, open]);

  const toggle = () => {
    setOpen((o) => !o);
    if (items === null)
      start(async () => {
        const res = await callAction(loadChatAction);
        setItems(res.ok ? res.data : []);
        if (!res.ok) setError(actionError(t, res.error));
      });
  };

  const send = (question: string) => {
    const q = question.trim();
    if (!q || pending) return;
    setError(null);
    setText("");
    setItems((list) => [...(list ?? []), { id: crypto.randomUUID(), role: "user", content: q }]);
    start(async () => {
      const res = await callAction(() => sendChatAction(q));
      if (!res.ok) return setError(actionError(t, res.error));
      setItems((list) => [...(list ?? []), { id: crypto.randomUUID(), role: "assistant", content: res.data.reply, proposals: res.data.proposals }]);
    });
  };

  const markDone = (itemId: string, index: number) =>
    setItems((list) => (list ?? []).map((m) => (m.id === itemId ? { ...m, proposals: m.proposals?.map((p, i) => (i === index ? { ...p, done: true } : p)) } : m)));

  return (
    <div className="no-print" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      {open && (
        <section
          id="chat-panel"
          aria-label={c.title}
          className="fixed bottom-24 end-4 z-40 flex h-[min(36rem,calc(100dvh-7.5rem))] w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-card shadow-[var(--shadow-lift)] animate-[fadeUp_.15s_ease-out] sm:end-6"
        >
          <header className="border-b border-line px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-semibold">{c.title}</h2>
                <p className="text-sm text-muted">{c.line}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label={c.close} className="rounded-xl p-1.5 text-ink-soft hover:bg-surface">
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden>
                  <path d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6 6.4 5Z" />
                </svg>
              </button>
            </div>
            <MoreDetails label={t.app.moreDetails} className="mt-1">
              <p>{c.more}</p>
              {!canAct && <p>{c.viewerNote}</p>}
            </MoreDetails>
          </header>

          <div role="log" aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {items === null ? (
              <p className="text-muted">{c.loading}</p>
            ) : items.length === 0 ? (
              <div className="space-y-2">
                <p className="text-muted">{c.empty}</p>
                {c.suggestions.map((s) => (
                  <button key={s} type="button" disabled={pending} onClick={() => send(s)} className="block w-full rounded-2xl border border-line bg-white px-4 py-2.5 text-start font-medium hover:border-brand/40 hover:bg-surface">
                    {s}
                  </button>
                ))}
              </div>
            ) : (
              items.map((m) => (
                <div key={m.id} className={cx("flex flex-col gap-2", m.role === "user" ? "items-end" : "items-start")}>
                  <p dir="auto" data-role={m.role} className={cx("max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 [overflow-wrap:anywhere]", m.role === "user" ? "bg-brand text-white" : "bg-surface text-ink")}>
                    {m.content}
                  </p>
                  {m.proposals?.map((p, i) => (
                    <div key={i} className="w-full rounded-2xl border border-brand/30 bg-brand/5 p-3">
                      <p className="text-sm font-medium text-muted">{c.proposed}</p>
                      <p className="font-semibold [overflow-wrap:anywhere]">{p.title}</p>
                      {p.implementedOn && <p className="text-sm text-ink-soft">{c.implementedOn(p.implementedOn)}</p>}
                      <div className="mt-2 flex justify-start">
                        {p.done ? (
                          <p role="status" className="font-semibold text-good">{c.done}</p>
                        ) : (
                          <ActionButton
                            label={t.app.workflow.actions[p.action]}
                            pendingLabel={t.app.workflow.saving}
                            variant="secondary"
                            confirm={c.confirm(p.title)}
                            action={async () => {
                              const res = await transitionAction({ id: p.opportunityId, action: p.action, note: p.note, implementedOn: p.implementedOn });
                              if (res.ok) markDone(m.id, i);
                              return res;
                            }}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )}
            {pending && items !== null && <p className="text-muted">{c.thinking}</p>}
            {error && <p role="alert" className="text-bad">{error}</p>}
            <div ref={end} />
          </div>

          <form
            className="flex items-end gap-2 border-t border-line p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(text);
                }
              }}
              rows={1}
              maxLength={1000}
              placeholder={c.placeholder}
              aria-label={c.placeholder}
              className="max-h-28 min-h-11 min-w-0 flex-1 resize-none rounded-2xl border border-line px-4 py-2.5"
            />
            <Button type="submit" disabled={pending || !text.trim()}>{c.send}</Button>
          </form>
          {items !== null && items.length > 0 && (
            <div className="flex justify-start border-t border-line px-3 py-1.5 text-sm">
              <ActionButton
                label={c.clear}
                pendingLabel={c.clearing}
                variant="ghost"
                confirm={c.clearConfirm}
                action={async () => {
                  const res = await clearChatAction();
                  if (res.ok) setItems([]);
                  return res;
                }}
              />
            </div>
          )}
        </section>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="chat-panel"
        aria-label={c.open}
        title={c.open}
        className="fixed bottom-6 end-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand-gradient text-white shadow-[var(--shadow-lift)] transition hover:brightness-110 sm:end-6"
      >
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden>
          <path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 5v2h10V9H7Zm0 4v2h7v-2H7Z" />
        </svg>
      </button>
    </div>
  );
}
