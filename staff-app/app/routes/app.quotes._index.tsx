import type { LoaderFunctionArgs } from "react-router";
import { Link, useLoaderData } from "react-router";
import db from "../db.server";
import { requireStaff } from "../lib/staff.server";
import { QUOTE_LABEL, formatGbp, quoteTotals } from "../lib/rules.ts";
import { Pill, cell, statusTone, table } from "../lib/ui";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);
  const qs = await db.quote.findMany({ where: { shop: who.shop }, include: { customer: true, items: true }, orderBy: { createdAt: "desc" }, take: 200 });
  return { rows: qs.map((q) => ({ id: q.id, name: q.customer.name, status: q.status, total: formatGbp(quoteTotals(q.items, q.vatBps > 0, q.vatBps).totalPence) })) };
};

export default function Quotes() {
  const { rows } = useLoaderData<typeof loader>();
  return (
    <s-page heading="Quotes">
      <s-section>
        {rows.length === 0 ? <p>No quotes yet. Start one from an enquiry.</p> : (
          <table style={table}><thead><tr><th style={cell}>Customer</th><th style={cell}>Total</th><th style={cell}>Status</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td style={cell}><Link to={r.id}>{r.name}</Link></td><td style={cell}>{r.total}</td><td style={cell}><Pill tone={statusTone(r.status)}>{QUOTE_LABEL[r.status as keyof typeof QUOTE_LABEL]}</Pill></td></tr>)}</tbody></table>
        )}
      </s-section>
    </s-page>
  );
}
