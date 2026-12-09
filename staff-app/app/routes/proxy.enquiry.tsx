import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { createEnquiry, parseEnquiry } from "../lib/enquiries.server";

// Public intake. The store's Book / Contact forms post to /apps/true-fit/enquiry (Shopify App Proxy),
// so Shopify signs the request and we only accept calls that really came through the store.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.public.appProxy(request);
  if (!session) return Response.json({ ok: false, error: "Store not connected." }, { status: 503 });
  const parsed = parseEnquiry(await request.formData());
  if ("error" in parsed) return Response.json({ ok: parsed.error === "ok", error: parsed.error === "ok" ? undefined : parsed.error }, { status: parsed.error === "ok" ? 200 : 422 });
  const result = await createEnquiry(session.shop, parsed);
  return Response.json({ ok: true, id: result.id });
};
