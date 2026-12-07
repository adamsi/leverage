import { requireContext } from "@/server/auth";
import { orgDomains } from "@/domain/onboarding";
import { PROFILES } from "@/engine/profiles";
import { resyncDemoAction } from "@/server/actions/analysis";
import { deleteBusinessAction } from "@/server/actions/team";
import { listTeam } from "@/server/stores/org";
import { getI18n } from "@/i18n/server";
import { ActionButton } from "@/components/action-button";
import { SettingsForm } from "@/components/settings-form";
import { TeamPanel } from "@/components/team-panel";
import { Card, PageHeader } from "@/components/ui";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.app.settings.title };
}

export default async function SettingsPage() {
  const [{ org, role }, { t }] = await Promise.all([requireContext(), getI18n()]);
  const s = t.app.settings;
  const team = await listTeam(org.id);
  return (
    <>
      <PageHeader title={s.title} />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <h2 className="mb-5 text-2xl font-semibold">{s.profileTitle}</h2>
          <SettingsForm
            initial={{ name: org.name, industryProfile: org.industryProfile, currency: org.currency, aiEnabled: org.aiEnabled, domains: orgDomains(org.onboardingAnswers) }}
            profiles={Object.values(PROFILES).map((p) => ({ id: p.id, label: t.common.profile[p.id] }))}
          />
          <h2 className="mb-1 mt-10 text-2xl font-semibold">{t.app.team.title}</h2>
          <p className="mb-3 text-muted">{t.app.team.line}</p>
          <TeamPanel members={team.members} invites={team.invites} canManage={role === "owner"} />
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="text-xl font-semibold">{s.demoTitle}</h2>
            <p className="mt-1 text-muted">{s.demoBody}</p>
            <div className="mt-4"><ActionButton action={resyncDemoAction} label={s.resetDemo} pendingLabel={s.resetting} variant="secondary" /></div>
          </Card>
          <Card>
            <h2 className="text-xl font-semibold">{s.yourDataTitle}</h2>
            <p className="mt-1 text-muted">{s.yourDataBody}</p>
            <a href="/api/export/data" className="mt-3 inline-block font-semibold text-brand underline underline-offset-2">{s.downloadData}</a>
            {role === "owner" && (
              <div className="mt-4 border-t border-line pt-4">
                <ActionButton action={deleteBusinessAction} label={s.deleteBusiness} pendingLabel={s.deleting} variant="danger" confirm={s.deleteConfirm(org.name)} />
              </div>
            )}
          </Card>
          <Card>
            <h2 className="text-xl font-semibold">{s.aboutTitle}</h2>
            <dl className="mt-2 space-y-1 text-muted">
              <div className="flex justify-between gap-4"><dt>{s.version}</dt><dd className="font-mono">{process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? s.local}</dd></div>
              <div className="flex justify-between gap-4"><dt>{s.dataNow}</dt><dd className="text-end">{org.dataMode === "simulated" ? s.dataDemo : s.dataMine}</dd></div>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
