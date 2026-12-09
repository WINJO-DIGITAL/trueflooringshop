import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, useActionData, useLoaderData } from "react-router";
import db from "../db.server";
import { requireStaff } from "../lib/staff.server";
import { QUOTE_LABEL, depositPence, formatGbp, formatQty, lineTotalPence, parsePriceToPence, parseQtyToMilli, quoteTotals } from "../lib/rules.ts";
import { cell, field, row, table } from "../lib/ui";

const DEFAULT_DEPOSIT_BPS = 5000;

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);
  const q = await db.quote.findFirst({ where: { id: params.id, shop: who.shop }, include: { customer: true, items: { orderBy: { sort: "asc" } } } });
  if (!q) throw new Response("Not found", { status: 404 });
  const t = quoteTotals(q.items, q.vatBps > 0, q.vatBps);
  return {
    isOwner: who.isOwner,
    q: { id: q.id, status: q.status, customer: q.customer.name, invoiceUrl: q.invoiceUrl, enquiryId: q.enquiryId },
    items: q.items.map((i) => ({ id: i.id, kind: i.kind, description: i.description, qty: formatQty(i.quantityMilli), unit: formatGbp(i.unitPence), line: formatGbp(lineTotalPence(i.quantityMilli, i.unitPence)) })),
    total: formatGbp(t.totalPence), deposit: formatGbp(depositPence(t.totalPence, DEFAULT_DEPOSIT_BPS)),
  };
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { who, admin } = await requireStaff(request);
  const q = await db.quote.findFirst({ where: { id: params.id, shop: who.shop }, include: { customer: true, items: true } });
  if (!q) throw new Response("Not found", { status: 404 });
  const form = await request.formData();
  const intent = String(form.get("intent"));
  if (intent === "addItem") {
    if (q.status !== "draft") return { error: "Only draft quotes can be changed." };
    const kind = String(form.get("kind")) === "discount" ? "discount" : "item";
    if (kind === "discount" && !who.isOwner) return { error: "Only the owner can add a discount." }; // enforced server-side
    const description = String(form.get("description") ?? "").trim().slice(0, 200);
    const unitPence = parsePriceToPence(String(form.get("price") ?? ""));
    const quantityMilli = parseQtyToMilli(String(form.get("qty") ?? "1"));
    if (!description || unitPence === null || quantityMilli === null) return { error: "Check the description, quantity and price." };
    await db.quoteItem.create({ data: { quoteId: q.id, kind, description, unitPence, quantityMilli, sort: q.items.length } });
  } else if (intent === "removeItem") {
    if (q.status !== "draft") return { error: "Only draft quotes can be changed." };
    await db.quoteItem.deleteMany({ where: { id: String(form.get("itemId")), quoteId: q.id } });
  } else if (intent === "send") {
    if (q.status !== "draft") return { error: "Already sent." };
    const t = quoteTotals(q.items, q.vatBps > 0, q.vatBps);
    if (t.totalPence <= 0) return { error: "The quote total must be above £0 before it can be sent." };
    const deposit = depositPence(t.totalPence, DEFAULT_DEPOSIT_BPS);
    // Deposit is taken through a Shopify draft order, so payment, receipts and refunds live in Shopify.
    const res = await admin.graphql(
      `#graphql
      mutation depositOrder($input: DraftOrderInput!) {
        draftOrderCreate(input: $input) { draftOrder { id invoiceUrl } userErrors { message } }
      }`,
      { variables: { input: {
        email: q.customer.email || undefined,
        note: `Deposit for quote ${q.id}. Quote total ${formatGbp(t.totalPence)}.`,
        tags: ["true-fit-quote-deposit"],
        lineItems: [{ title: `Deposit (${formatGbp(deposit)} of ${formatGbp(t.totalPence)})`, quantity: 1, originalUnitPriceWithCurrency: { amount: (deposit / 100).toFixed(2), currencyCode: "GBP" } }],
      } } },
    );
    const json = await res.json();
    const errs = json.data?.draftOrderCreate?.userErrors ?? [];
    if (errs.length) return { error: errs.map((e: { message: string }) => e.message).join(" ") };
    const d = json.data.draftOrderCreate.draftOrder;
    await db.quote.update({ where: { id: q.id }, data: { status: "sent", sentAt: new Date(), depositPence: deposit, shopifyDraftOrderId: d.id, invoiceUrl: d.invoiceUrl } });
    // Queued for staff to review and send; nothing leaves automatically.
    await db.message.create({ data: { shop: who.shop, channel: q.customer.email ? "email" : "sms", purpose: "service", toAddress: q.customer.email || q.customer.phone, subject: "Your quote from True Fit Flooring", body: `Hi ${q.customer.name.split(" ")[0] || "there"}, your quote is ${formatGbp(t.totalPence)}. Secure your fitting date with the ${formatGbp(deposit)} deposit: ${d.invoiceUrl}`, enquiryId: q.enquiryId } });
    if (q.enquiryId) await db.enquiry.update({ where: { id: q.enquiryId }, data: { status: "quoted" } });
  } else if (intent === "respond") {
    const status = String(form.get("status"));
    if (!["accepted", "declined"].includes(status) || q.status !== "sent") return { error: "Not allowed." };
    await db.quote.update({ where: { id: q.id }, data: { status } });
    if (q.enquiryId) await db.enquiry.update({ where: { id: q.enquiryId }, data: { status: status === "accepted" ? "won" : "lost", lostReason: status === "declined" ? "Declined quote" : "" } });
  }
  return null;
};

export default function QuotePage() {
  const { q, items, total, deposit, isOwner } = useLoaderData<typeof loader>();
  const err = (useActionData<typeof action>() as { error?: string } | null)?.error;
  const draft = q.status === "draft";
  return (
    <s-page heading={`Quote for ${q.customer}`}>
      {err ? <s-banner tone="critical">{err}</s-banner> : null}
      <s-section heading={`${QUOTE_LABEL[q.status as keyof typeof QUOTE_LABEL]} — total ${total}, deposit ${deposit}`}>
        <table style={table}><tbody>
          {items.map((i) => (
            <tr key={i.id}><td style={cell}>{i.kind === "discount" ? "Discount: " : ""}{i.description}</td><td style={cell}>{i.qty} × {i.unit}</td><td style={cell}>{i.kind === "discount" ? "−" : ""}{i.line}</td>
              <td style={cell}>{draft ? <Form method="post"><input type="hidden" name="intent" value="removeItem" /><input type="hidden" name="itemId" value={i.id} /><button>Remove</button></Form> : null}</td></tr>
          ))}
        </tbody></table>
        {draft ? (
          <Form method="post" style={{ ...row, marginTop: 12 }}>
            <input type="hidden" name="intent" value="addItem" />
            <input name="description" placeholder="e.g. Luxury vinyl, supplied" required style={{ ...field, flex: 2 }} />
            <input name="qty" placeholder="Qty" defaultValue="1" style={{ ...field, width: 80 }} />
            <input name="price" placeholder="£ each" required style={{ ...field, width: 100 }} />
            <select name="kind" style={{ ...field, width: "auto" }}><option value="item">Item</option>{isOwner ? <option value="discount">Discount (owner)</option> : null}</select>
            <button type="submit">Add line</button>
          </Form>
        ) : null}
      </s-section>
      <s-section>
        {draft ? <Form method="post"><input type="hidden" name="intent" value="send" /><button type="submit">Send quote &amp; deposit link</button></Form> : null}
        {q.status === "sent" ? (
          <>
            {q.invoiceUrl ? <p>Deposit link: <a href={q.invoiceUrl} target="_blank" rel="noreferrer">{q.invoiceUrl}</a></p> : null}
            <Form method="post" style={row}><input type="hidden" name="intent" value="respond" /><button name="status" value="accepted">Customer accepted</button><button name="status" value="declined">Customer declined</button></Form>
          </>
        ) : null}
      </s-section>
    </s-page>
  );
}
