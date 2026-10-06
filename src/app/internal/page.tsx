import type { Metadata } from "next";
import { logoutAction } from "@/app/actions/auth";
import { secondaryButtonClass } from "@/components/styles";
import { requireStaff } from "@/server/session";

export const metadata: Metadata = { title: "Portal internal | Alen Laundry" };

const ROLE_LABELS = { admin: "Admin", employee: "Karyawan", driver: "Driver", customer: "Pelanggan" } as const;

export default async function InternalHome() {
  const user = await requireStaff("/internal");
  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-10">
      <div>
        <h1 className="text-2xl font-bold">Portal internal</h1>
        <p className="mt-1 text-ink-soft">
          {user.name} · {ROLE_LABELS[user.role]}
        </p>
      </div>
      <p className="text-ink-soft">Halaman kerja karyawan dan driver segera hadir.</p>
      <form action={logoutAction}>
        <button type="submit" className={`${secondaryButtonClass} w-full`}>
          Keluar
        </button>
      </form>
    </main>
  );
}
