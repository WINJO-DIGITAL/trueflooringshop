import db from "../db.server";
import { authenticate } from "../shopify.server";

export type Role = "owner" | "staff";
export type Who = { shop: string; userId: string; name: string; role: Role; isOwner: boolean };

/**
 * Who is using the admin area. Shopify already decides who can open the app at all (store staff permissions).
 * On top of that the first person to open it becomes the owner (like the first-account claim in the old app);
 * everyone after is "staff" until an owner promotes them. Owner-only: discounts, staff list, settings, deleting.
 */
export async function requireStaff(request: Request) {
  const ctx = await authenticate.admin(request);
  const shop = ctx.session.shop;
  const userId = String(ctx.sessionToken?.sub ?? "unknown");
  let row = await db.staff.findUnique({ where: { shop_email: { shop, email: userId } } });
  if (!row) {
    const owners = await db.staff.count({ where: { shop, role: "owner", active: true } });
    row = await db.staff.create({ data: { shop, email: userId, role: owners === 0 ? "owner" : "staff" } });
  }
  if (!row.active) throw new Response("Your access has been removed.", { status: 403 });
  const who: Who = { shop, userId, name: row.name || "Staff", role: row.role as Role, isOwner: row.role === "owner" };
  return { ...ctx, who };
}

export function requireOwner(who: Who) {
  if (!who.isOwner) throw new Response("Only the owner can do that.", { status: 403 });
}
