import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import db from "../db.server";
import { requireStaff } from "../lib/staff.server";
import { STATUS_LABEL, ENQUIRY_STATUSES, formatGbp, quoteTotals } from "../lib/rules.ts";
import { cell, table } from "../lib/ui";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);
  const since = new Date(); since.setDate(since.getDate() - 30);
  const [enq, quotes] = await Promise.all([
    db.enquiry.findMany({ where: { shop: who.shop, createdAt: { gte: since } } }),
    db.quote.findMany({ where: { shop: who.shop, createdAt: { gte: since } }, include: { items: true } }),
  ]);
  const count = (k: (e: (typeof enq)[number]) => string) => enq.reduce<Record<string, number>>((m, e) => ((m[k(e)] = (m[k(e)] ?? 0) + 1), m), {});
  const by = (status: string) => quotes.filter((q) => q.status === status).reduce((n, q) => n + quoteTotals(q.items, q.vatBps > 0, q.vatBps).totalPence, 0);
  const won = enq.filter((e) => e.status === "won").length;
  return {
    total: enq.length, won, winRate: enq.length ? Math.round((won / enq.length) * 100) : 0,
    stages: ENQUIRY_STATUSES.map((s) => ({ label: STATUS_LABEL[s], n: enq.filter((e) => e.status === s).length })),
    sources: Object.entries(count((e) => e.source)).sort((a, b) => b[1] - a[1]),
    lost: Object.entries(count((e) => (e.status === "lost" ? e.lostReason || "Other" : ""))).filter(([k]) => k),
    accepted: formatGbp(by("accepted")), outstanding: formatGbp(by("sent")), declined: formatGbp(by("declined")),
  };
};

export default function Report() {
  const r = useLoaderData<typeof loader>();
  return (
    <s-page heading="Last 30 days">
      <s-section heading="Summary">
        <p><strong>{r.total}</strong> enquiries · <strong>{r.won}</strong> won ({r.winRate}%) · accepted quotes {r.accepted} · still waiting {r.outstanding} · declined {r.declined}</p>
      </s-section>
      <s-section heading="Where enquiries are up to">
        <table style={table}><tbody>{r.stages.map((s) => <tr key={s.label}><td style={cell}>{s.label}</td><td style={cell}>{s.n}</td></tr>)}</tbody></table>
      </s-section>
      <s-section heading="Where they came from">
        <table style={table}><tbody>{r.sources.map(([k, n]) => <tr key={k}><td style={cell}>{k}</td><td style={cell}>{n}</td></tr>)}</tbody></table>
      </s-section>
      <s-section heading="Why we lost jobs">
        {r.lost.length === 0 ? <p>None yet.</p> : <table style={table}><tbody>{r.lost.map(([k, n]) => <tr key={k}><td style={cell}>{k}</td><td style={cell}>{n}</td></tr>)}</tbody></table>}
      </s-section>
    </s-page>
  );
}
