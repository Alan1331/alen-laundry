import type { Metadata } from "next";
import { ROLE_LABELS } from "@/lib/staff";
import { getDb } from "@/server/db";
import { requireStaff } from "@/server/session";
import { listStaff } from "@/server/staff";
import { ActiveToggle } from "./active-toggle";
import { StaffForm } from "./staff-form";

export const metadata: Metadata = { title: "Staf | Alen Laundry" };

export default async function StaffPage() {
  const user = await requireStaff("/internal/staf", ["admin"]);
  const staff = await listStaff(await getDb(), user);

  return (
    <main className="space-y-8">
      <h1 className="text-2xl font-bold">Staf</h1>

      <section aria-labelledby="list-heading" className="space-y-3">
        <h2 id="list-heading" className="text-lg font-bold">
          Akun staf
        </h2>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {staff.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {member.name}
                  {!member.active && (
                    <span className="rounded-full bg-bad-wash px-2 py-0.5 text-xs font-semibold text-bad">Nonaktif</span>
                  )}
                </p>
                <p className="text-sm text-ink-soft">
                  {ROLE_LABELS[member.role]}, <span className="font-mono">+{member.phone}</span>
                </p>
              </div>
              {member.id !== user.id && <ActiveToggle id={member.id} name={member.name} active={member.active} />}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="add-heading" className="space-y-3">
        <h2 id="add-heading" className="text-lg font-bold">
          Tambah staf
        </h2>
        <StaffForm />
      </section>
    </main>
  );
}
