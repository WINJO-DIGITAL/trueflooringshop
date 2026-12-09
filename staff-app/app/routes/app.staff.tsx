import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, useLoaderData } from "react-router";
import db from "../db.server";
import { requireOwner, requireStaff } from "../lib/staff.server";
import { cell, row, table } from "../lib/ui";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { who } = await requireStaff(request);
  requireOwner(who);
  const staff = await db.staff.findMany({ where: { shop: who.shop }, orderBy: { createdAt: "asc" } });
  return { staff: staff.map((s) => ({ id: s.id, name: s.name || "(not named yet)", userId: s.email, role: s.role, active: s.active })), me: who.userId };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { who } = await requireStaff(request);
  requireOwner(who);
  const f = await request.formData();
  const id = String(f.get("id"));
  const intent = String(f.get("intent"));
  const target = await db.staff.findFirst({ where: { id, shop: who.shop } });
  if (!target) return null;
  if (target.email === who.userId && intent !== "rename") return { error: "You can't change your own access." };
  if (intent === "rename") await db.staff.update({ where: { id }, data: { name: String(f.get("name") ?? "").slice(0, 80) } });
  else if (intent === "role") await db.staff.update({ where: { id }, data: { role: f.get("role") === "owner" ? "owner" : "staff" } });
  else if (intent === "active") await db.staff.update({ where: { id }, data: { active: f.get("active") === "1" } });
  return null;
};

export default function StaffPage() {
  const { staff, me } = useLoaderData<typeof loader>();
  return (
    <s-page heading="Staff">
      <s-section>
        <p>People appear here the first time they open this app. Who can open it at all is set in Shopify under Settings → Users and permissions.</p>
        <table style={table}><tbody>{staff.map((s) => (
          <tr key={s.id}>
            <td style={cell}><Form method="post" style={row}><input type="hidden" name="intent" value="rename" /><input type="hidden" name="id" value={s.id} /><input name="name" defaultValue={s.name === "(not named yet)" ? "" : s.name} placeholder="Name" /><button>Save name</button></Form></td>
            <td style={cell}>{s.role}{s.userId === me ? " (you)" : ""}</td>
            <td style={cell}>{s.userId === me ? null : (<Form method="post" style={row}><input type="hidden" name="id" value={s.id} />
              <button name="intent" value="role" onClick={(e) => { (e.currentTarget.form!.elements.namedItem("role") as HTMLInputElement).value = s.role === "owner" ? "staff" : "owner"; }}>{s.role === "owner" ? "Make staff" : "Make owner"}</button><input type="hidden" name="role" defaultValue="" />
              <input type="hidden" name="active" value={s.active ? "0" : "1"} /><button name="intent" value="active">{s.active ? "Remove access" : "Restore access"}</button></Form>)}</td>
          </tr>))}</tbody></table>
      </s-section>
    </s-page>
  );
}
