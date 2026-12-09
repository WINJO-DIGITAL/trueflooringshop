import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, useLoaderData } from "react-router";
import db from "../db.server";
import { requireStaff } from "../lib/staff.server";
import { TEXT_OPT_OUT_LINE, isBlocked, normaliseIdentifier, textPurpose, type Scope } from "../lib/consent.ts";
import { formatWhen } from "../lib/rules.ts";
import { cell, row, table } from "../lib/ui";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);
  const shop = who.shop;
  const [pending, alerts, emails] = await Promise.all([
    db.message.findMany({ where: { shop, channel: "sms", purpose: { not: "internal" }, status: { in: ["pending", "opened"] } }, orderBy: { createdAt: "asc" } }),
    db.message.findMany({ where: { shop, purpose: "internal" }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.message.findMany({ where: { shop, channel: "email" }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  const sup = await db.suppression.findMany({ where: { shop } });
  const scopeOf = (id: string) => (sup.find((s) => s.identifier === id)?.scope ?? null) as Scope | null;
  return {
    pending: pending.map((m) => {
      const blocked = isBlocked(m.purpose as "service" | "followup", m.purpose === "followup" ? "followup" : "quote", scopeOf(normaliseIdentifier("sms", m.toAddress)));
      return { id: m.id, to: m.toAddress, body: m.purpose === "followup" ? `${m.body} ${TEXT_OPT_OUT_LINE}` : m.body, when: formatWhen(m.createdAt.toISOString()), blocked, status: m.status };
    }),
    alerts: alerts.map((m) => ({ id: m.id, body: m.body, when: formatWhen(m.createdAt.toISOString()) })),
    emails: emails.map((m) => ({ id: m.id, to: m.toAddress, subject: m.subject, status: m.status, when: formatWhen(m.createdAt.toISOString()) })),
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { who } = await requireStaff(request);
  const f = await request.formData();
  const id = String(f.get("id"));
  const status = String(f.get("status"));
  if (!["opened", "sent", "skipped"].includes(status)) return null;
  await db.message.updateMany({ where: { id, shop: who.shop }, data: { status, sentAt: status === "sent" ? new Date() : undefined } });
  return null;
};

export default function Texts() {
  const { pending, alerts, emails } = useLoaderData<typeof loader>();
  return (
    <s-page heading="Texts & alerts">
      <s-section heading="Texts to send">
        {pending.length === 0 ? <p>Nothing waiting.</p> : pending.map((m) => (
          <div key={m.id} style={{ borderBottom: "1px solid #eee", padding: "8px 0" }}>
            <strong>{m.to}</strong> <small>{m.when}</small>
            <p>{m.body}</p>
            {m.blocked ? <p><em>This person has asked not to be contacted this way. Skip it.</em></p> : (
              <Form method="post" style={row}>
                <input type="hidden" name="id" value={m.id} />
                <a href={`sms:${m.to}?&body=${encodeURIComponent(m.body)}`}>Open in Messages</a>
                <button name="status" value="sent">Mark sent</button><button name="status" value="skipped">Skip</button>
              </Form>
            )}
          </div>
        ))}
      </s-section>
      <s-section heading="Alerts for the team">
        {alerts.map((a) => <p key={a.id}><small>{a.when}</small> {a.body}</p>)}
      </s-section>
      <s-section heading="Emails">
        <table style={table}><tbody>{emails.map((e) => <tr key={e.id}><td style={cell}>{e.when}</td><td style={cell}>{e.to}</td><td style={cell}>{e.subject}</td><td style={cell}>{e.status}</td></tr>)}</tbody></table>
      </s-section>
    </s-page>
  );
}
