import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Link, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import db from "../db.server";
import { requireStaff } from "../lib/staff.server";
import { formatGbp, formatWhen } from "../lib/rules.ts";
import { quoteTotals } from "../lib/rules.ts";
import { cell, table } from "../lib/ui";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);
  const shop = who.shop;
  const [fresh, toFollow, visits, sentQuotes] = await Promise.all([
    db.enquiry.count({ where: { shop, status: "new" } }),
    db.enquiry.count({ where: { shop, status: { in: ["contacted", "visit_offered", "quoted"] } } }),
    db.visitSlot.findMany({ where: { shop, status: "booked", startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" }, take: 5, include: { enquiry: { include: { customer: true } } } }),
    db.quote.findMany({ where: { shop, status: "sent" }, include: { items: true } }),
  ]);
  const outstanding = sentQuotes.reduce((n, q) => n + quoteTotals(q.items, q.vatBps > 0, q.vatBps).totalPence, 0);
  return {
    fresh, toFollow, outstanding: formatGbp(outstanding), sentCount: sentQuotes.length,
    visits: visits.map((v) => ({ id: v.id, when: formatWhen(v.startsAt.toISOString()), who: v.enquiry?.customer.name ?? "—", enquiryId: v.enquiryId })),
  };
};

export default function Today() {
  const d = useLoaderData<typeof loader>();
  return (
    <s-page heading="Today">
      <s-section heading="Needs you">
        <p><Link to="/app/enquiries?status=new"><strong>{d.fresh}</strong> new enquiries</Link> · <strong>{d.toFollow}</strong> being followed up · <Link to="/app/quotes">{d.sentCount} quotes out ({d.outstanding} waiting)</Link></p>
      </s-section>
      <s-section heading="Coming up">
        {d.visits.length === 0 ? <p>No visits booked.</p> : (
          <table style={table}><tbody>
            {d.visits.map((v) => (<tr key={v.id}><td style={cell}>{v.when}</td><td style={cell}>{v.enquiryId ? <Link to={`/app/enquiries/${v.enquiryId}`}>{v.who}</Link> : v.who}</td></tr>))}
          </tbody></table>
        )}
      </s-section>
    </s-page>
  );
}
export const headers: HeadersFunction = (a) => boundary.headers(a);
