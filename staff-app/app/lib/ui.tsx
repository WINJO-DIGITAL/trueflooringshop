import type { CSSProperties, ReactNode } from "react";

export const field: CSSProperties = { width: "100%", padding: "8px 10px", border: "1px solid #c9c9c9", borderRadius: 8, font: "inherit", boxSizing: "border-box" };
export const row: CSSProperties = { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" };
export const table: CSSProperties = { width: "100%", borderCollapse: "collapse" };
export const cell: CSSProperties = { padding: "8px 6px", borderBottom: "1px solid #eee", textAlign: "left", verticalAlign: "top" };

export function Pill({ children, tone }: { children: ReactNode; tone?: "good" | "warn" | "bad" }) {
  const bg = tone === "good" ? "#d9f2e1" : tone === "warn" ? "#fff0c2" : tone === "bad" ? "#fcd9d9" : "#e8e8e8";
  return <span style={{ background: bg, borderRadius: 999, padding: "2px 10px", fontSize: 12 }}>{children}</span>;
}
export const statusTone = (s: string) => (s === "won" || s === "accepted" ? "good" : s === "lost" || s === "declined" ? "bad" : s === "new" ? "warn" : undefined);
