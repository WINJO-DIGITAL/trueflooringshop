import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, redirect, useLoaderData } from "react-router";
import db from "../db.server";
import { requireStaff } from "../lib/staff.server";
import { ENQUIRY_STATUSES, STATUS_LABEL, formatWhen, isEnquiryStatus, telHref } from "../lib/rules.ts";
import { field, row } from "../lib/ui";

const LOST_REASONS = ["Too expensive", "Went elsewhere", "No reply", "Changed their mind", "Outside our area", "Other"];

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);
  const e = await db.enquiry.findFirst({ where: { id: params.id, shop: who.shop }, include: { customer: true, notes: { orderBy: { createdAt: "desc" } }, slots: { orderBy: { startsAt: "asc" } }, quotes: true } });
  if (!e) throw new Response("Not found", { status: 404 });
  return {
    e: {
      id: e.id, status: e.status, lostReason: e.lostReason, kind: e.kind, source: e.source, description: e.description, created: formatWhen(e.createdAt.toISOString()),
      customer: e.customer,
      notes: e.notes.map((n) => ({ id: n.id, author: n.author, body: n.body, when: formatWhen(n.createdAt.toISOString()) })),
      slots: e.slots.map((s) => ({ id: s.id, when: formatWhen(s.startsAt.toISOString()), status: s.status })),
      quotes: e.quotes.map((q) => ({ id: q.id, status: q.status })),
    },
  };
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { who } = await requireStaff(request);
  const form = await request.formData();
  const intent = String(form.get("intent"));
  const e = await db.enquiry.findFirst({ where: { id: params.id, shop: who.shop } });
  if (!e) throw new Response("Not found", { status: 404 });
  if (intent === "status") {
    const status = String(form.get("status"));
    if (!isEnquiryStatus(status)) return { error: "Unknown status" };
    const lostReason = status === "lost" ? String(form.get("lostReason") || "Other") : "";
    await db.enquiry.update({ where: { id: e.id }, data: { status, lostReason } });
  } else if (intent === "note") {
    const body = String(form.get("body") ?? "").trim().slice(0, 2000);
    if (body) await db.note.create({ data: { enquiryId: e.id, body, author: who.name } });
  } else if (intent === "slot") {
    const start = new Date(String(form.get("startsAt")));
    if (Number.isNaN(start.getTime()) || start.getTime() < Date.now() + 60 * 60 * 1000) return { error: "Pick a time at least an hour from now." };
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const clash = await db.visitSlot.findFirst({ where: { shop: who.shop, status: { in: ["offered", "booked"] }, startsAt: { lt: end }, endsAt: { gt: start } } });
    if (clash) return { error: "That time overlaps another visit." };
    await db.visitSlot.create({ data: { shop: who.shop, enquiryId: e.id, startsAt: start, endsAt: end } });
    if (e.status === "new" || e.status === "contacted") await db.enquiry.update({ where: { id: e.id }, data: { status: "visit_offered" } });
  } else if (intent === "slotStatus") {
    const status = String(form.get("status"));
    if (!["booked", "done", "cancelled"].includes(status)) return { error: "Bad status" };
    await db.visitSlot.updateMany({ where: { id: String(form.get("slotId")), shop: who.shop }, data: { status } });
    if (status === "booked") await db.enquiry.update({ where: { id: e.id }, data: { status: "visit_booked" } });
  } else if (intent === "newQuote") {
    const q = await db.quote.create({ data: { shop: who.shop, enquiryId: e.id, customerId: e.customerId } });
    return redirect(`/app/quotes/${q.id}`);
  }
  return null;
};

export default function EnquiryPage() {
  const { e } = useLoaderData<typeof loader>();
  const c = e.customer;
  return (
    <s-page heading={c.name}>
      <s-section heading="Contact">
        <p>
          {c.phone ? <a href={telHref(c.phone)}>{c.phone}</a> : null}{c.phone && c.email ? " · " : ""}{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : null}
        </p>
        <p>{[c.address, c.postcode].filter(Boolean).join(", ")}</p>
        <p>{e.kind} · from {e.source} · {e.created}</p>
        {e.description ? <p>“{e.description}”</p> : null}
      </s-section>
      <s-section heading="Stage">
        <Form method="post" style={row}>
          <input type="hidden" name="intent" value="status" />
          <select name="status" defaultValue={e.status} style={{ ...field, width: "auto" }}>
            {ENQUIRY_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          <select name="lostReason" defaultValue={e.lostReason || "Other"} style={{ ...field, width: "auto" }} aria-label="If lost, why">
            {LOST_REASONS.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button type="submit">Save</button>
        </Form>
        <small>The “why” is only used if you choose Lost.</small>
      </s-section>
      <s-section heading="Visits">
        {e.slots.map((s) => (
          <Form method="post" key={s.id} style={row}>
            <input type="hidden" name="intent" value="slotStatus" /><input type="hidden" name="slotId" value={s.id} />
            <span>{s.when} — {s.status}</span>
            <button name="status" value="booked">Booked</button><button name="status" value="done">Done</button><button name="status" value="cancelled">Cancel</button>
          </Form>
        ))}
        <Form method="post" style={row}>
          <input type="hidden" name="intent" value="slot" />
          <input type="datetime-local" name="startsAt" required style={{ ...field, width: "auto" }} />
          <button type="submit">Offer this time</button>
        </Form>
      </s-section>
      <s-section heading="Quotes">
        {e.quotes.map((q) => <p key={q.id}><a href={`/app/quotes/${q.id}`}>Quote ({q.status})</a></p>)}
        <Form method="post"><input type="hidden" name="intent" value="newQuote" /><button type="submit">Start a quote</button></Form>
      </s-section>
      <s-section heading="Notes">
        <Form method="post" style={row}>
          <input type="hidden" name="intent" value="note" />
          <input name="body" placeholder="Add a note…" style={{ ...field, flex: 1 }} /><button type="submit">Add</button>
        </Form>
        {e.notes.map((n) => <p key={n.id}><small>{n.when} · {n.author}</small><br />{n.body}</p>)}
      </s-section>
    </s-page>
  );
}
