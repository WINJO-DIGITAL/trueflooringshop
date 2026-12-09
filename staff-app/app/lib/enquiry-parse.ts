import { normaliseEmail, normalisePhone } from "./consent.ts";

export type EnquiryInput = {
  name: string; email: string; phone: string; postcode: string; address?: string;
  description: string; kind?: string; source?: string; consentText?: boolean; roomCount?: number | null;
};

const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);

export function parseEnquiry(form: FormData | URLSearchParams): EnquiryInput | { error: string } {
  const g = (k: string) => form.get(k);
  const name = clean(g("name"), 120);
  const email = normaliseEmail(clean(g("email"), 200));
  const phone = normalisePhone(clean(g("phone"), 40));
  if (!name) return { error: "Please tell us your name." };
  if (!email && !phone) return { error: "Please give an email or phone number." };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "That email doesn't look right." };
  if (clean(g("website"), 10)) return { error: "ok" }; // honeypot: pretend success upstream
  return {
    name, email, phone,
    postcode: clean(g("postcode"), 12),
    address: clean(g("address"), 200),
    description: clean(g("message") || g("description"), 2000),
    kind: ["fit", "supply", "callback"].includes(String(g("kind"))) ? String(g("kind")) : "fit",
    source: clean(g("source"), 30) || "website",
    consentText: g("consent_text") === "on" || g("consent_text") === "true",
    roomCount: Number(g("rooms")) > 0 ? Math.min(50, Number(g("rooms"))) : null,
  };
}

