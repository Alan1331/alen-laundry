import type { Metadata } from "next";
import { sectionsFor } from "@/lib/workflow";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { listOrdersForStaff } from "@/server/staff-orders";
import { OrderRow } from "./order-row";

export const metadata: Metadata = { title: "Tugas | Alen Laundry" };

export default async function InternalHome() {
  const user = await requireStaff("/internal");
  const sections = sectionsFor(user.role);
  const orders = await listOrdersForStaff(await getDb(), user, {
    statuses: sections.map((section) => section.status),
    oldestFirst: true,
    limit: 200,
  });

  return (
    <main className="space-y-8">
      <h1 className="text-2xl font-bold">Tugas hari ini</h1>
      {sections.map((section) => {
        const items = orders.filter((order) => order.status === section.status);
        return (
          <section key={section.status} aria-labelledby={`h-${section.status}`} className="space-y-3">
            <h2 id={`h-${section.status}`} className="flex items-baseline gap-2 text-lg font-bold">
              {section.title}
              <span className="rounded-full bg-brand-wash px-2.5 py-0.5 font-mono text-sm text-brand-strong">{items.length}</span>
            </h2>
            {items.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-4 text-ink-soft">{section.empty}</p>
            ) : (
              <ul className="space-y-3">
                {items.map((order) => (
                  <li key={order.code}>
                    <OrderRow order={order} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </main>
  );
}
