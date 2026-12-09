// Message purposes, opt-outs and who may be contacted. Pure rules with no database access, so they
// can be tested on their own. The database side is in consent-db.ts.
//
// How messages are classified (UK GDPR / PECR, plain version, for Roger to confirm):
//
//   internal  Goes to the owner or staff, not to a customer. Never blocked.
//   service   Needed to carry out something the customer asked for or paid for: booking
//             confirmations, the quote they requested, receipts, order updates, a reminder of a visit
//             they booked. Not marketing. A "stop follow-ups" request does not block these.
//   followup  Chasing or nudging, such as "your fitting date is held, pay the deposit". This leans
//             towards direct marketing, so it only goes to people who have not objected, and it
//             always carries a way to opt out.
//
// The app sends no newsletters or promotions, and has no marketing list.
//
// Opt-outs are stored against the email address or phone number itself, not against a customer
// record. A duplicate customer, a re-entered enquiry or a new quote therefore cannot undo an
// opt-out.

export type Purpose = "service" | "followup" | "internal";
export type Channel = "email" | "sms";
/** followup: stop follow-up messages. all: stop everything except records of something just done. */
export type Scope = "followup" | "all";

/** Emails to the business itself. */
const INTERNAL_MAIL = new Set([
  "owner_booking",
  "payment_owner",
  "payment_review",
  "order_owner",
  "owner_question",
  "text_waiting",
  "staff_invite",
]);

/** Emails a customer needs in order to receive what they asked for. */
const SERVICE_MAIL = new Set([
  "booking_confirmation",
  "cancellation",
  "customer_reminder",
  "slot_offer",
  "slots_withdrawn",
  "quote_sent",
  "payment_receipt",
  "order_confirmation",
  "order_update",
  "question_ack",
  "note_shared",
  "balance_request",
]);

/**
 * Records of something the person has just done (a payment, an order, a booking or its
 * cancellation). These still go out after "stop everything", because they are the person's own
 * receipt. Everything else stops.
 */
const ESSENTIAL_MAIL = new Set(["payment_receipt", "order_confirmation", "booking_confirmation", "cancellation"]);

/** An unknown kind is treated as a follow-up, so a new message type cannot skip the opt-out check. */
export function mailPurpose(kind: string): Purpose {
  if (INTERNAL_MAIL.has(kind)) return "internal";
  if (SERVICE_MAIL.has(kind)) return "service";
  return "followup";
}

export const TEXT_PURPOSE: Record<"quote" | "reminder" | "balance", Purpose> = {
  quote: "service",
  balance: "service",
  reminder: "followup",
};

export function textPurpose(kind: string): Purpose {
  return TEXT_PURPOSE[kind as keyof typeof TEXT_PURPOSE] ?? "followup";
}

/** Should this message be held back, given the opt-out recorded for the address or number (or none)? */
export function isBlocked(purpose: Purpose, kind: string, scope: Scope | null): boolean {
  if (purpose === "internal" || !scope) return false;
  if (scope === "all") return !ESSENTIAL_MAIL.has(kind);
  return purpose === "followup";
}

/** The stricter of two opt-outs. */
export function strongerScope(a: Scope | null, b: Scope | null): Scope | null {
  if (a === "all" || b === "all") return "all";
  return a ?? b;
}

/** One form per email address, so "Ada@Example.com " and "ada@example.com" are the same person. */
export function normaliseEmail(value: string): string {
  const v = String(value ?? "").trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? v : "";
}

/**
 * One form per UK or international phone number, digits only, country code first, so
 * "07700 900123", "+44 7700 900123", "0044 7700 900123" and "+44 (0)7700 900123" match.
 * Returns "" when it cannot be a real number.
 */
export function normalisePhone(value: string): string {
  let d = String(value ?? "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = `44${d.slice(1)}`;
  d = d.replace(/\D/g, "");
  if (d.startsWith("440")) d = `44${d.slice(3)}`; // "+44 (0)7700…" keeps a stray trunk zero
  return d.length >= 9 && d.length <= 15 ? d : "";
}

export function normaliseIdentifier(channel: Channel, value: string): string {
  return channel === "email" ? normaliseEmail(value) : normalisePhone(value);
}

/** Wording every follow-up text ends with. Staff send these by hand, so the way to stop is a reply. */
export const TEXT_OPT_OUT_LINE = "Reply STOP and we won't text you again about this.";
