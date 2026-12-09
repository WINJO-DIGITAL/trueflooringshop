import type { LoaderFunctionArgs } from "react-router";
import { Link, useLoaderData } from "react-router";
import db from "../db.server";
import { requireStaff } from "../lib/staff.server";
import { ENQUIRY_STATUSES, STATUS_LABEL, formatWhen, isEnquiryStatus } from "../lib/rules.ts";
import { Pill, cell, statusTone, table } from "../lib/ui";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);
  const status = new URL(request.url).searchParams.get("status") ?? "";
  const rows = await db.enquiry.findMany({
    where: { shop: who.shop, ...(isEnquiryStatus(status) ? { status } : {}) },
    include: { customer: true }, orderBy: { createdAt: "desc" }, take: 200,
  });
  return { status, rows: rows.map((e) => ({ id: e.id, name: e.customer.name, postcode: e.customer.postcode, status: e.status, kind: e.kind, source: e.source, when: formatWhen(e.createdAt.toISOString()) })) };
};

export default function Enquiries() {
  const { status, rows } = useLoaderData<typeof loader>();
  return (
    <s-page heading="Enquiries">
      <s-section>
        <p>
          <Link to="/app/enquiries">All</Link>
          {ENQUIRY_STATUSES.map((s) => <span key={s}> · <Link to={`?status=${s}`} style={{ fontWeight: s === status ? 700 : 400 }}>{STATUS_LABEL[s]}</Link></span>)}
        </p>
        {rows.length === 0 ? <p>Nothing here yet.</p> : (
          <table style={table}>
            <thead><tr><th style={cell}>When</th><th style={cell}>Customer</th><th style={cell}>Postcode</th><th style={cell}>Type</th><th style={cell}>Source</th><th style={cell}>Status</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td style={cell}>{r.when}</td><td style={cell}><Link to={r.id}>{r.name}</Link></td><td style={cell}>{r.postcode}</td><td style={cell}>{r.kind}</td><td style={cell}>{r.source}</td>
                <td style={cell}><Pill tone={statusTone(r.status)}>{STATUS_LABEL[r.status as keyof typeof STATUS_LABEL]}</Pill></td></tr>
            ))}</tbody>
          </table>
        )}
      </s-section>
    </s-page>
  );
}
