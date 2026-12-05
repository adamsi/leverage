import { requireContext } from "@/server/auth";
import { PROFILES } from "@/engine/profiles";
import { resyncDemoAction } from "@/server/actions/analysis";
import { ActionButton } from "@/components/action-button";
import { SettingsForm } from "@/components/settings-form";
import { Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { org } = await requireContext();
  return (
    <>
      <PageHeader title="Settings" subtitle="Your business profile and how Leverage explains its findings." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-5 text-2xl font-semibold">Business profile</h2>
          <SettingsForm
            initial={{ name: org.name, industryProfile: org.industryProfile, currency: org.currency, aiEnabled: org.aiEnabled }}
            profiles={Object.values(PROFILES).map((p) => ({ id: p.id, label: p.label }))}
          />
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="text-xl font-semibold">Demo data</h2>
            <p className="mt-2 text-muted">Regenerate the simulated business and re-run the analysis. Your own files are not touched.</p>
            <div className="mt-4"><ActionButton action={resyncDemoAction} label="Reset demo data" pendingLabel="Resetting…" variant="secondary" /></div>
          </Card>
          <Card>
            <h2 className="text-xl font-semibold">About this build</h2>
            <dl className="mt-2 space-y-1 text-muted">
              <div className="flex justify-between"><dt>Version</dt><dd className="font-mono">{process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local"}</dd></div>
              <div className="flex justify-between"><dt>Data used now</dt><dd>{org.dataMode === "simulated" ? "Demo (simulated)" : "Your data"}</dd></div>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
