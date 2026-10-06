import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-10">
      <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
      <p className="text-ink-soft">Alamat yang kamu buka tidak ada, atau pesanan itu bukan milik akunmu.</p>
      <Link
        href="/pesanan"
        className="press inline-flex min-h-12 w-fit items-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-strong"
      >
        Lihat pesanan saya
      </Link>
    </main>
  );
}
