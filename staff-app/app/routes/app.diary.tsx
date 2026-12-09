import type { LoaderFunctionArgs } from "react-router";
import { Link, useLoaderData } from "react-router";
import db from "../db.server";
import { requireStaff } from "../lib/staff.server";
import { formatWhen } from "../lib/rules.ts";
import { cell, table } from "../lib/ui";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);
  const slots = await db.visitSlot.findMany({
    where: { shop: who.shop, status: { in: ["offered", "booked"] }, startsAt: { gte: new Date(Date.now() - 86400000) } },
    orderBy: { startsAt: "asc" }, take: 100, include: { enquiry: { include: { customer: true } } },
  });
  return { rows: slots.map((s) => ({ id: s.id, when: formatWhen(s.startsAt.toISOString()), status: s.status, name: s.enquiry?.customer.name ?? "—", postcode: s.enquiry?.customer.postcode ?? "", enquiryId: s.enquiryId })) };
};

export default function Diary() {
  const { rows } = useLoaderData<typeof loader>();
  return (
    <s-page heading="Visit diary">
      <s-section>
        {rows.length === 0 ? <p>Nothing in the diary. Offer a visit time from an enquiry.</p> : (
          <table style={table}><thead><tr><th style={cell}>When</th><th style={cell}>Customer</th><th style={cell}>Postcode</th><th style={cell}>Status</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td style={cell}>{r.when}</td><td style={cell}>{r.enquiryId ? <Link to={`/app/enquiries/${r.enquiryId}`}>{r.name}</Link> : r.name}</td><td style={cell}>{r.postcode}</td><td style={cell}>{r.status === "booked" ? "Booked" : "Offered"}</td></tr>)}</tbody></table>
        )}
      </s-section>
    </s-page>
  );
}
