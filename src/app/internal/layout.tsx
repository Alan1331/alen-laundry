import { logoutAction } from "@/app/actions/auth";
import { ROLE_LABELS } from "@/lib/staff";
import { isStaff } from "@/lib/roles";
import { canRecordOffline } from "@/lib/workflow";
import { getCurrentUser } from "@/server/session";
import { InternalNav, type NavItem } from "./internal-nav";

export default async function InternalLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  // Pages do their own sign-in check; this only decides whether to draw the header.
  if (!user || !isStaff(user.role)) return <>{children}</>;

  const items: NavItem[] = [
    { href: "/internal", label: "Tugas" },
    ...(user.role === "admin" ? [{ href: "/internal/dasbor", label: "Dasbor" }] : []),
    { href: "/internal/pesanan", label: "Semua pesanan" },
    ...(canRecordOffline(user.role) ? [{ href: "/internal/nota-offline", label: "Nota offline" }] : []),
    ...(user.role === "admin"
      ? [
          { href: "/internal/pengeluaran", label: "Pengeluaran" },
          { href: "/internal/harga", label: "Harga" },
          { href: "/internal/staf", label: "Staf" },
        ]
      : []),
  ];

  return (
    <div className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16">
      <header className="sticky top-0 z-10 -mx-4 space-y-1 border-b border-line bg-bg/95 px-4 pt-4 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-bold text-brand">Alen Laundry</p>
            <p className="truncate text-sm text-ink-soft">
              {user.name} ({ROLE_LABELS[user.role]})
            </p>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="press min-h-11 rounded-xl px-4 text-sm font-semibold text-ink-soft hover:bg-brand-wash">
              Keluar
            </button>
          </form>
        </div>
        <InternalNav items={items} />
      </header>
      <div className="pt-6">{children}</div>
    </div>
  );
}
