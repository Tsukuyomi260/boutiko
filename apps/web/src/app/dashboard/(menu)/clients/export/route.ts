import { NextResponse } from "next/server";
import { listCustomers, type CustomerRow } from "@/lib/customers";
import { minorUnit } from "@/lib/format";
import { getMyStore } from "@/lib/store";

/** Export CSV des clients (Excel, Google Sheets). Lecture soumise à la RLS du vendeur. */
export async function GET(request: Request) {
  const store = await getMyStore();
  if (!store) return NextResponse.redirect(new URL("/connexion", request.url));
  // La base rend 1000 clients au plus à chaque lecture.
  const rows: CustomerRow[] = [];
  for (let page = 1; page <= 50; page++) {
    const part = await listCustomers(store, { q: "", onlyBuyers: false, sort: "recent", page, limit: 1000 });
    rows.push(...part.rows);
    if (part.rows.length < 1000) break;
  }

  // Point-virgule + BOM : s'ouvre correctement dans Excel en français.
  const cell = (v: string | number | null) => {
    const s = v == null ? "" : String(v);
    // Neutralise les formules (=, +, -, @) injectées dans un nom. Un numéro de téléphone reste intact.
    const safe = /^[=+\-@]/.test(s) && !/^\+\d+$/.test(s) ? `'${s}` : s;
    return /[;"\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const div = 10 ** minorUnit(store.currency);
  const lines = [
    ["Nom", "E-mail", "Téléphone", "Pays", "Achats", `Total dépensé (${store.currency})`, "Dernier achat", "Premier contact"].join(";"),
    ...rows.map((r) =>
      [r.name, r.email, r.phone, r.country, r.paidOrders, r.totalSpent / div, r.lastPaidAt?.slice(0, 10) ?? "", r.createdAt.slice(0, 10)]
        .map(cell)
        .join(";"),
    ),
  ];
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(`﻿${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clients-${store.slug}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
