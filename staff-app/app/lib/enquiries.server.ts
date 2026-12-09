import db from "../db.server";
import { dedupeKey } from "./rules.ts";

import type { EnquiryInput } from "./enquiry-parse.ts";
export { parseEnquiry } from "./enquiry-parse.ts";
export type { EnquiryInput };

/** Creates (or returns the existing duplicate of) an enquiry and its customer, plus an internal alert for staff. */
export async function createEnquiry(shop: string, input: EnquiryInput) {
  const key = dedupeKey(input.email, input.postcode, input.description);
  const existing = await db.enquiry.findUnique({ where: { shop_dedupeKey: { shop, dedupeKey: key } } });
  if (existing) return { id: existing.id, duplicate: true };
  const customer = await db.customer.create({
    data: { shop, name: input.name, email: input.email, phone: input.phone, address: input.address ?? "", postcode: input.postcode },
  });
  const enquiry = await db.enquiry.create({
    data: {
      shop, customerId: customer.id, kind: input.kind ?? "fit", source: input.source ?? "website",
      description: input.description, roomCount: input.roomCount ?? null, dedupeKey: key, consentText: !!input.consentText,
    },
  });
  await db.message.create({
    data: {
      shop, channel: "sms", purpose: "internal", toAddress: "owner",
      body: `New ${input.kind ?? "fit"} enquiry from ${input.name} (${input.postcode || "no postcode"}). ${input.phone || input.email}`,
      enquiryId: enquiry.id,
    },
  });
  return { id: enquiry.id, duplicate: false };
}
