import "server-only";
import type { SnapshotRow } from "@/domain/snapshot";
import type { Category, DataMode, Datasets } from "@/domain/types";
import { db } from "../db";

export type SourceKind = "simulated" | "upload" | "gmail" | "priority";

export interface SourceRow {
  id: string;
  kind: SourceKind;
  category: Category;
  isSimulated: boolean;
  status: string;
  lastSyncedAt: Date | null;
  lastError: string | null;
  rows: number;
  months: number;
  lastMonth: string | null; // YYYY-MM
}

export interface SyncRunRow {
  id: string;
  sourceId: string;
  status: "running" | "succeeded" | "failed";
  startedAt: Date;
  records: number;
  fileName: string | null;
  error: string | null;
}

const TABLE: Record<Category, string> = {
  sales: "sales_facts",
  marketing: "marketing_facts",
  inventory: "inventory_facts",
  finance: "finance_facts",
};

export async function ensureSource(orgId: string, kind: SourceKind, category: Category): Promise<string> {
  const [row] = await db()<{ id: string }[]>`
    insert into data_sources (org_id, kind, category, is_simulated) values (${orgId}, ${kind}, ${category}, ${kind === "simulated"})
    on conflict (org_id, kind, category) do update set kind = excluded.kind
    returning id`;
  return row.id;
}

export async function listSources(orgId: string): Promise<SourceRow[]> {
  const sql = db();
  const counts = (table: string) => sql`
    select source_id, count(*) as rows, count(distinct month) as months, max(month) as last_month
    from ${sql(table)} where org_id = ${orgId} group by source_id`;
  return sql<SourceRow[]>`
    select s.id, s.kind, s.category, s.is_simulated, s.status, s.last_synced_at, s.last_error,
      coalesce(c.rows, 0)::int as rows, coalesce(c.months, 0)::int as months, to_char(c.last_month, 'YYYY-MM') as last_month
    from data_sources s
    left join (${counts(TABLE.sales)} union all ${counts(TABLE.marketing)} union all ${counts(TABLE.inventory)} union all ${counts(TABLE.finance)}) c
      on c.source_id = s.id
    where s.org_id = ${orgId} order by s.is_simulated desc, s.kind, s.category`;
}

export async function recentRuns(orgId: string, limit = 12): Promise<SyncRunRow[]> {
  return db()<SyncRunRow[]>`
    select id, source_id, status, started_at, records, file_name, error from sync_runs
    where org_id = ${orgId} order by started_at desc limit ${limit}`;
}

export async function startRun(orgId: string, sourceId: string, file?: { name: string; hash: string }): Promise<string> {
  const sql = db();
  await sql`update data_sources set status = 'syncing' where id = ${sourceId} and org_id = ${orgId}`;
  const [r] = await sql<{ id: string }[]>`
    insert into sync_runs (org_id, source_id, status, file_name, file_hash)
    values (${orgId}, ${sourceId}, 'running', ${file?.name ?? null}, ${file?.hash ?? null}) returning id`;
  return r.id;
}

export async function finishRun(orgId: string, runId: string, sourceId: string, result: { records: number } | { error: string }) {
  const sql = db();
  const error = "error" in result ? result.error : null;
  await sql`
    update sync_runs set status = ${error ? "failed" : "succeeded"}, finished_at = now(),
      records = ${"records" in result ? result.records : 0}, error = ${error}
    where id = ${runId} and org_id = ${orgId}`;
  await sql`
    update data_sources set status = ${error ? "failed" : "ok"}, last_error = ${error},
      last_synced_at = case when ${error === null} then now() else last_synced_at end
    where id = ${sourceId} and org_id = ${orgId}`;
}

/** True only when this exact file was the source's latest import: an older file may have been replaced since. */
export async function fileAlreadyImported(orgId: string, sourceId: string, hash: string): Promise<boolean> {
  const [r] = await db()<{ fileHash: string | null }[]>`
    select file_hash from sync_runs where org_id = ${orgId} and source_id = ${sourceId} and status = 'succeeded'
    order by started_at desc limit 1`;
  return r?.fileHash === hash;
}

/** How many stored rows an import of these months would replace (months are "YYYY-MM"). */
export async function countRowsInMonths(orgId: string, kind: SourceKind, category: Category, months: string[]): Promise<number> {
  const sql = db();
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from ${sql(TABLE[category])}
    where org_id = ${orgId} and month = any(${months.map((m) => `${m}-01`)}::date[])
      and source_id in (select id from data_sources where org_id = ${orgId} and kind = ${kind} and category = ${category})`;
  return r.n;
}

/**
 * Replace a source's rows for the months present in `records` (all months when `allMonths`).
 * Re-importing an updated export therefore replaces, never duplicates.
 */
export async function replaceFacts(
  orgId: string,
  sourceId: string,
  category: Category,
  records: Record<string, unknown>[],
  opts: { allMonths?: boolean } = {},
): Promise<number> {
  const table = TABLE[category];
  const months = [...new Set(records.map((r) => `${r.month}-01`))];
  await db().begin(async (tx) => {
    if (opts.allMonths) await tx`delete from ${tx(table)} where org_id = ${orgId} and source_id = ${sourceId}`;
    else if (months.length)
      await tx`delete from ${tx(table)} where org_id = ${orgId} and source_id = ${sourceId} and month = any(${months}::date[])`;
    const rows = records.map((r) => ({ ...r, month: `${r.month}-01`, orgId, sourceId }));
    for (let i = 0; i < rows.length; i += 1000) await tx`insert into ${tx(table)} ${tx(rows.slice(i, i + 1000) as never[])}`;
  });
  return records.length;
}

export async function deleteSource(orgId: string, sourceId: string) {
  await db()`delete from data_sources where id = ${sourceId} and org_id = ${orgId}`;
}

export async function hasRealData(orgId: string): Promise<boolean> {
  const [r] = await db()`select 1 from data_sources where org_id = ${orgId} and not is_simulated limit 1`;
  return Boolean(r);
}

/**
 * Totals for the snapshot of one data mode: revenue and ad spend by channel, expenses by category
 * (each over the last 12 months that kind of data reaches) and stock value by category in its latest month.
 */
export async function snapshotRows(orgId: string, mode: DataMode): Promise<SnapshotRow[]> {
  const sql = db();
  const src = sql`select id from data_sources where org_id = ${orgId} and is_simulated = ${mode === "simulated"}`;
  const part = (category: Category, label: string, value: ReturnType<typeof sql>, months: number) => sql`
    select ${category}::text as category, ${sql(label)} as label, sum(${value})::float8 as value,
      to_char(min(month), 'YYYY-MM') as first_month, to_char(max(month), 'YYYY-MM') as last_month
    from ${sql(TABLE[category])} where org_id = ${orgId} and source_id in (${src})
      and month > (select max(month) from ${sql(TABLE[category])} where org_id = ${orgId} and source_id in (${src})) - make_interval(months => ${months})
    group by ${sql(label)}`;
  return sql<SnapshotRow[]>`
    ${part("sales", "channel", sql`gross_revenue - discounts - returns_amount`, 12)}
    union all ${part("marketing", "channel", sql`spend`, 12)}
    union all ${part("inventory", "category", sql`on_hand_units * unit_cost`, 1)}
    union all ${part("finance", "category", sql`amount`, 12)}`;
}

/** Load facts for one data mode only: simulated and real data are never mixed. */
export async function loadDatasets(orgId: string, mode: DataMode): Promise<Datasets> {
  const sql = db();
  const sim = mode === "simulated";
  const src = sql`select id from data_sources where org_id = ${orgId} and is_simulated = ${sim}`;
  const [sales, marketing, inventory, finance] = await Promise.all([
    sql`select to_char(month, 'YYYY-MM') as month, channel, product_category, order_size, orders, gross_revenue, discounts,
          returns_amount, returned_orders, cogs, shipping_cost, shipping_charged, new_customers
        from sales_facts where org_id = ${orgId} and source_id in (${src})`,
    sql`select to_char(month, 'YYYY-MM') as month, channel, spend, clicks, attributed_orders, attributed_revenue, new_customers
        from marketing_facts where org_id = ${orgId} and source_id in (${src})`,
    sql`select to_char(month, 'YYYY-MM') as month, sku, category, on_hand_units, unit_cost, unit_price, units_sold,
          stockout_days, purchased_units, lead_time_days
        from inventory_facts where org_id = ${orgId} and source_id in (${src})`,
    sql`select to_char(month, 'YYYY-MM') as month, category, amount, behavior
        from finance_facts where org_id = ${orgId} and source_id in (${src})`,
  ]);
  return { sales, marketing, inventory, finance } as unknown as Datasets;
}
