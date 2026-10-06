import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-8">
      <Link href="/" className="mb-8 text-lg font-bold text-brand">
        Alen Laundry
      </Link>
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm">{children}</div>
    </main>
  );
}
