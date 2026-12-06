"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { inviteAction, removeInviteAction, removeMemberAction } from "@/server/actions/team";
import type { Role, TeamMember } from "@/server/stores/org";
import { useI18n } from "@/i18n/client";
import { ActionButton } from "./action-button";
import { callAction } from "./call-action";
import { actionError } from "./format";
import { Button, Chip, MoreDetails } from "./ui";

/** Who can open this business. Only the owner sees the invite form and the remove buttons. */
export function TeamPanel({ members, invites, canManage }: { members: TeamMember[]; invites: { email: string; role: Role }[]; canManage: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const s = t.app.team;
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"editor" | "viewer">("editor");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-line">
        {members.map((m) => (
          <li key={m.userId} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="min-w-0"><bdi className="[overflow-wrap:anywhere]">{m.email ?? s.noEmail}</bdi> <Chip className="bg-surface text-ink-soft">{s.roles[m.role]}</Chip></span>
            {canManage && m.role !== "owner" && (
              <ActionButton action={removeMemberAction.bind(null, m.userId)} label={s.remove} pendingLabel={s.removing} variant="ghost" confirm={s.removeConfirm} />
            )}
          </li>
        ))}
        {invites.map((i) => (
          <li key={i.email} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="min-w-0"><bdi className="[overflow-wrap:anywhere]">{i.email}</bdi> <Chip className="bg-warn/10 text-warn">{s.invited(s.roles[i.role])}</Chip></span>
            {canManage && <ActionButton action={removeInviteAction.bind(null, i.email)} label={s.remove} pendingLabel={s.removing} variant="ghost" />}
          </li>
        ))}
      </ul>
      {canManage && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await callAction(() => inviteAction({ email, role }));
              setError(res.ok ? null : actionError(t, res.error));
              if (res.ok) setEmail("");
              router.refresh();
            });
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <label className="block min-w-0">
              <span className="mb-1 block font-medium">{s.email}</span>
              <input type="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} className="w-full min-w-0 rounded-xl border border-line px-4 py-2.5" />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium">{s.role}</span>
              <select value={role} onChange={(e) => setRole(e.target.value as "editor" | "viewer")} className="w-full rounded-xl border border-line bg-white px-4 py-2.5">
                <option value="editor">{s.roles.editor}</option>
                <option value="viewer">{s.roles.viewer}</option>
              </select>
            </label>
          </div>
          <Button type="submit" variant="secondary" disabled={pending}>{pending ? s.inviting : s.invite}</Button>
          {error && <p role="alert" className="text-bad">{error}</p>}
          <MoreDetails label={t.app.moreDetails}>
            <p>{s.howItWorks}</p>
            <p>{s.rolesExplained}</p>
          </MoreDetails>
        </form>
      )}
    </div>
  );
}
