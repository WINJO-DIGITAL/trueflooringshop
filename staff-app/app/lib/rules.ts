/** Pure business rules for visits, money and reminders. No I/O. */
import { TEXT_OPT_OUT_LINE } from "./consent.ts";

export const BIZ_ID = "biz_truefit";
export const TZ = "Europe/London";
export const MAX_SLOTS = 10;
export const MIN_LEAD_MS = 60 * 60 * 1000;

export const ENQUIRY_STATUSES = [
  "new",
  "contacted",
  "visit_offered",
  "visit_booked",
  "quoted",
  "won",
  "lost",
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const STATUS_LABEL: Record<EnquiryStatus, string> = {
  new: "New enquiry",
  contacted: "Contacted",
  visit_offered: "Visit offered",
  visit_booked: "Visit booked",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost",
};

export const QUOTE_STATUSES = ["draft", "sent", "accepted", "declined", "expired"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const QUOTE_LABEL: Record<QuoteStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
};

export function isEnquiryStatus(value: string): value is EnquiryStatus {
  return (ENQUIRY_STATUSES as readonly string[]).includes(value);
}

/** Largest amount any single payable total may reach: just under a 32-bit integer of pence, which is what the database stores. */
export const MAX_TOTAL_PENCE = 2_000_000_000;
/** The VAT rate must be a whole number of basis points from 0% to 30% (the Settings screen enforces the same range). */
export const MAX_VAT_BPS = 3000;

export function isValidVatBps(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_VAT_BPS;
}

/** Money for people to read. A value that is not a real number of pence shows a dash, never "£NaN" or "£Infinity". */
export function formatGbp(pence: number): string {
  if (typeof pence !== "number" || !Number.isFinite(pence)) return "—";
  const sign = pence < 0 ? "-" : "";
  const abs = Math.abs(Math.round(pence));
  const pounds = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}£${pounds.toLocaleString("en-GB")}.${String(rem).padStart(2, "0")}`;
}

export function formatQty(milli: number): string {
  return (milli / 1000).toFixed(3).replace(/\.?0+$/, "");
}

export function lineTotalPence(quantityMilli: number, unitPence: number): number {
  return Math.round((quantityMilli * unitPence) / 1000);
}

/** A quote line's effect on the total. Discount lines are entered as a positive amount and subtract. */
export function signedLinePence(item: { quantityMilli: number; unitPence: number; kind?: string }): number {
  const value = lineTotalPence(item.quantityMilli, item.unitPence);
  return item.kind === "discount" ? -value : value;
}

/**
 * Totals in whole pence. Each line is rounded half-up to a penny, VAT is worked out once on the subtotal and
 * rounded half-up, and a quote can never total below zero. An invalid VAT rate or an amount too large for the
 * database throws instead of producing a wrong number.
 */
export function quoteTotals(
  items: { quantityMilli: number; unitPence: number; kind?: string }[],
  vatRegistered: boolean,
  vatRateBps: number,
): { subtotalPence: number; vatPence: number; totalPence: number } {
  if (vatRegistered && !isValidVatBps(vatRateBps)) throw new RangeError("The VAT rate is not valid.");
  for (const item of items) {
    if (!Number.isSafeInteger(item.quantityMilli) || !Number.isSafeInteger(item.unitPence)) {
      throw new RangeError("A quote line has an invalid quantity or price.");
    }
  }
  const subtotalPence = Math.max(0, items.reduce((sum, item) => sum + signedLinePence(item), 0));
  const vatPence = vatRegistered ? Math.round((subtotalPence * vatRateBps) / 10000) : 0;
  const totalPence = subtotalPence + vatPence;
  if (!Number.isSafeInteger(totalPence) || totalPence > MAX_TOTAL_PENCE) throw new RangeError("The quote total is too large.");
  return { subtotalPence, vatPence, totalPence };
}

/**
 * A price typed by a person, in UK format, to whole pence. Accepted: 12, 12.5, 12.50, £12.50, 1,250 and 1,250.00
 * (commas only as thousands separators, in groups of three). Everything else is refused rather than guessed at:
 * a decimal comma ("12,50"), a trailing or repeated currency sign, scientific notation, signs, spaces inside the
 * number, leading zeros, and any digits that are not plain 0-9. Zero is a valid price (a free line); the quote
 * total must still be above zero before it can be sent.
 */
export function parsePriceToPence(raw: string): number | null {
  if (typeof raw !== "string" || raw.length > 24) return null;
  const text = raw.trim();
  const match = /^£?\s?((?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+))(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const pounds = Number(match[1].replace(/,/g, ""));
  const pence = pounds * 100 + Number((match[2] ?? "").padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(pence) || pence > 10_000_000_00) return null;
  return pence;
}

export function parseQtyToMilli(raw: string): number | null {
  if (typeof raw !== "string" || raw.length > 16) return null;
  const cleaned = raw.trim();
  if (!/^\d+(\.\d{1,3})?$/.test(cleaned)) return null;
  const milli = Math.round(Number(cleaned) * 1000);
  if (!Number.isFinite(milli) || milli <= 0 || milli > 1_000_000) return null;
  return milli;
}

export function dedupeKey(email: string, postcode: string, description: string): string {
  return [
    email.trim().toLowerCase(),
    postcode.trim().toLowerCase().replace(/\s+/g, ""),
    description.trim().toLowerCase().replace(/\s+/g, " "),
  ].join("|");
}

export function londonDateString(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function londonHour(date: Date): number {
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return Number(hour);
}

export function addDaysToDateString(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function londonDayRange(now: Date, count: number): string[] {
  const start = londonDateString(now);
  return Array.from({ length: count }, (_, i) => addDaysToDateString(start, i));
}

/** Convert a Europe/London wall time to a UTC ISO string. */
export function londonLocalToUtc(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const desired = Date.UTC(y, m - 1, d, hh, mm);
  let ms = desired;
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  for (let i = 0; i < 4; i += 1) {
    const parts = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
    const actual = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );
    if (actual === desired) break;
    ms += desired - actual;
  }
  return new Date(ms).toISOString();
}

export function formatClock(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

/** ISO weekday: 1 Monday … 7 Sunday, for a YYYY-MM-DD date. */
export function weekdayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return js === 0 ? 7 : js;
}

export function parseBookDays(value: string | null | undefined): number[] {
  const days = String(value ?? "")
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((day) => day >= 1 && day <= 7);
  return [...new Set(days)].sort((a, b) => a - b);
}

/** Open visit starts inside the weekly hours, skipping times that clash. */
export function buildOpenStarts(input: {
  now: Date;
  windowDays: number;
  visitMinutes: number;
  days: number[];
  start: string;
  end: string;
  busy: { startsAt: string; endsAt: string }[];
}): string[] {
  const [sh, sm] = input.start.split(":").map(Number);
  const [eh, em] = input.end.split(":").map(Number);
  if (![sh, sm, eh, em].every((n) => Number.isInteger(n))) return [];
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  if (endMin - startMin < input.visitMinutes) return [];
  const starts: string[] = [];
  for (const date of londonDayRange(input.now, input.windowDays)) {
    if (!input.days.includes(weekdayNumber(date))) continue;
    for (let minute = startMin; minute + input.visitMinutes <= endMin; minute += input.visitMinutes) {
      const hh = String(Math.floor(minute / 60)).padStart(2, "0");
      const mm = String(minute % 60).padStart(2, "0");
      const iso = londonLocalToUtc(date, `${hh}:${mm}`);
      const startMs = new Date(iso).getTime();
      const endMs = startMs + input.visitMinutes * 60 * 1000;
      if (startMs < input.now.getTime() + MIN_LEAD_MS) continue;
      const clash = input.busy.some((block) => rangesOverlap(
        startMs,
        endMs,
        new Date(block.startsAt).getTime(),
        new Date(block.endsAt).getTime(),
      ));
      if (!clash) starts.push(iso);
    }
  }
  return starts;
}

export function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

export function formatDateLabel(date: string | null): string {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatDay(isoOrDate: string): string {
  const asDate = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)
    ? new Date(londonLocalToUtc(isoOrDate, "12:00"))
    : new Date(isoOrDate);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(asDate);
}

export function rangesOverlap(a0: number, a1: number, b0: number, b1: number): boolean {
  return a0 < b1 && b0 < a1;
}

export type SlotDraft = { startsAt: string; endsAt: string };

export function validateOfferSlots(input: {
  starts: string[];
  durationMin: number;
  windowDays: number;
  now: Date;
  busy: { startsAt: string; endsAt: string }[];
}): { ok: true; slots: SlotDraft[] } | { ok: false; error: string } {
  if (input.starts.length < 1) return { ok: false, error: "Choose at least one time." };
  if (input.starts.length > MAX_SLOTS) {
    return { ok: false, error: `You can offer up to ${MAX_SLOTS} times.` };
  }
  const durationMs = input.durationMin * 60 * 1000;
  const windowEnd = input.now.getTime() + input.windowDays * 24 * 60 * 60 * 1000;
  const slots: SlotDraft[] = [];
  for (const startIso of input.starts) {
    const start = new Date(startIso).getTime();
    if (Number.isNaN(start)) return { ok: false, error: "One of the times is not valid." };
    const end = start + durationMs;
    if (start < input.now.getTime() + MIN_LEAD_MS) {
      return { ok: false, error: "Each time needs to be at least an hour from now." };
    }
    if (start > windowEnd) {
      return {
        ok: false,
        error: `Times need to fall within the next ${input.windowDays} days. Change this in Settings if you need a longer window.`,
      };
    }
    slots.push({ startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() });
  }
  const ordered = [...slots].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  for (let i = 1; i < ordered.length; i += 1) {
    if (rangesOverlap(
      new Date(ordered[i - 1].startsAt).getTime(),
      new Date(ordered[i - 1].endsAt).getTime(),
      new Date(ordered[i].startsAt).getTime(),
      new Date(ordered[i].endsAt).getTime(),
    )) {
      return { ok: false, error: "Two of those times overlap. Pick separate visits." };
    }
  }
  for (const slot of slots) {
    for (const block of input.busy) {
      if (rangesOverlap(
        new Date(slot.startsAt).getTime(),
        new Date(slot.endsAt).getTime(),
        new Date(block.startsAt).getTime(),
        new Date(block.endsAt).getTime(),
      )) {
        return {
          ok: false,
          error: `${formatWhen(slot.startsAt)} clashes with a visit already in the diary.`,
        };
      }
    }
  }
  return { ok: true, slots: ordered };
}

export function isQuoteExpired(status: string, expiryDate: string | null, todayLondon: string): boolean {
  if (status !== "sent" || !expiryDate) return false;
  return expiryDate < todayLondon;
}

export function canCustomerRespond(status: string, expiryDate: string | null, todayLondon: string): boolean {
  return status === "sent" && !isQuoteExpired(status, expiryDate, todayLondon);
}

export function reminderKindsDue(input: {
  now: Date;
  startsAt: Date;
  morningHour: number;
  customerHours: number;
  already: string[];
}): string[] {
  const due: string[] = [];
  const start = input.startsAt.getTime();
  const now = input.now.getTime();
  const sent = new Set(input.already);
  if (
    !sent.has("owner_morning") &&
    londonDateString(input.now) === londonDateString(input.startsAt) &&
    londonHour(input.now) >= input.morningHour &&
    now < start
  ) {
    due.push("owner_morning");
  }
  if (!sent.has("owner_30") && now >= start - 30 * 60 * 1000 && now < start + 15 * 60 * 1000) {
    due.push("owner_30");
  }
  if (
    input.customerHours > 0 &&
    !sent.has("customer") &&
    now >= start - input.customerHours * 60 * 60 * 1000 &&
    now < start
  ) {
    due.push("customer");
  }
  return due;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "there";
}

export function telHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("0")) return `tel:+44${digits.slice(1)}`;
  return `tel:${digits}`;
}

// ---- Deposits and payment plans -------------------------------------------

/** How long a fitting date stays held for the customer after the quote is sent. */
export const SLOT_HOLD_HOURS = 48;

export type PayPlan = "deposit" | "full";
/** The three kinds of payment against a quote. "balance" is what remains once a deposit has been paid. */
export type PaymentPurpose = PayPlan | "balance";

/** Deposit in pence for a total, from basis points (5000 = 50%). Never above the total. */
export function depositPence(totalPence: number, depositBps: number): number {
  if (!Number.isFinite(totalPence) || !Number.isFinite(depositBps) || totalPence <= 0) return 0;
  const bps = Math.min(10000, Math.max(0, Math.round(depositBps)));
  return Math.min(totalPence, Math.round((totalPence * bps) / 10000));
}

/** Amount to charge for a plan. Klarna and Clearpay are only offered on the full amount. */
export function planAmountPence(plan: PayPlan, totalPence: number, depositBps: number): number {
  return plan === "full" ? totalPence : depositPence(totalPence, depositBps);
}

/** Whether the fitting date is still held (no fitting date means nothing to hold). */
export function slotStillHeld(fitDate: string | null, holdUntil: Date | null, now: Date): boolean {
  if (!fitDate) return true;
  if (!holdUntil) return true;
  return now.getTime() <= holdUntil.getTime();
}

// ---- Two-tap texts ----------------------------------------------------------
// Texts are never sent by a provider. Each one is stored, then staff open it
// pre-filled in their own Messages app (tap 1) and confirm it was sent (tap 2).

export type TextKind = "quote" | "reminder" | "balance";

export const TEXT_LABEL: Record<TextKind, string> = {
  quote: "Quote and deposit link",
  reminder: "Deposit reminder",
  balance: "Final balance link",
};

/** sms: link that opens Messages with the number and text filled in. `?&body=` works on iOS and Android. */
export function smsHref(phone: string, body: string): string {
  return `sms:${phone.replace(/\s+/g, "")}?&body=${encodeURIComponent(body)}`;
}

type TextBase = { business: string; phone: string; name: string; reference: string; link: string };

function hello(name: string): string {
  const first = firstName(name);
  return first ? `Hi ${first},` : "Hi,";
}

export function quoteText(
  t: TextBase & { totalPence: number; depositPence: number; depositPercent: number; fitDate: string | null; holdHours: number },
): string {
  return [
    `${hello(t.name)} it's ${t.business}. Your quote ${t.reference} for ${formatGbp(t.totalPence)} is ready:`,
    t.link,
    `${t.fitDate ? `To confirm your fitting on ${formatDateLabel(t.fitDate)}` : "To confirm your booking"}, pay the ${t.depositPercent}% deposit (${formatGbp(t.depositPence)}) on that page.${t.fitDate ? ` We hold the date for ${t.holdHours} hours.` : ""} Klarna or Clearpay are paid in full.`,
    `Questions? Call ${t.phone}.`,
  ].join("\n\n");
}

export function reminderText(
  t: TextBase & { depositPence: number; fitDate: string | null; holdUntilLabel: string },
): string {
  return [
    `${hello(t.name)} a quick reminder from ${t.business} about quote ${t.reference}.`,
    t.fitDate ? `Your fitting date, ${formatDateLabel(t.fitDate)}, is held until ${t.holdUntilLabel}.` : null,
    `Pay the ${formatGbp(t.depositPence)} deposit to confirm: ${t.link}`,
    `Call ${t.phone} if you have questions. ${TEXT_OPT_OUT_LINE}`,
  ].filter((line): line is string => line !== null).join("\n");
}

export function balanceText(t: TextBase & { balancePence: number }): string {
  return [
    `${hello(t.name)} thanks for choosing ${t.business}. The work on quote ${t.reference} is finished.`,
    `The remaining ${formatGbp(t.balancePence)} can be paid here: ${t.link}`,
    `Call ${t.phone} if you have questions.`,
  ].join("\n");
}

/** Largest photo we accept, as base64 text (about 520 KB of picture). */
export const MAX_PHOTO_BASE64 = 700_000;

/**
 * Is this really a JPEG, PNG or WEBP of a sensible size? The declared type is not trusted: the file's own first
 * bytes must match it, and the text must be well-formed base64. (A script or web page renamed to .png is refused.)
 */
export function isImageData(contentType: string, data: string, maxLength = MAX_PHOTO_BASE64): boolean {
  if (typeof data !== "string" || data.length < 16 || data.length > maxLength) return false;
  if (data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false;
  let head: Uint8Array;
  try {
    const bin = atob(data.slice(0, 24));
    head = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return false;
  }
  const at = (i: number) => head[i] ?? -1;
  if (contentType === "image/jpeg") return at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff;
  if (contentType === "image/png") return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => at(i) === b);
  if (contentType === "image/webp") return String.fromCharCode(at(0), at(1), at(2), at(3)) === "RIFF" && String.fromCharCode(at(8), at(9), at(10), at(11)) === "WEBP";
  return false;
}

/** A filename safe to store and show: no path parts, no control characters, bounded length. */
export function safeFilename(name: string): string {
  const base = String(name ?? "").split(/[\\/]/).pop() ?? "";
  const cleaned = Array.from(base)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code > 0x1f && code !== 0x7f && !'<>:"|?*'.includes(ch);
    })
    .join("")
    .trim()
    .slice(0, 120);
  return cleaned || "photo.jpg";
}
