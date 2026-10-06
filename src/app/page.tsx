import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <h1 className="text-3xl font-bold">Alen Laundry</h1>
      <p className="text-ink-soft">
        Laundry kiloan di Jatimulya, Tambun Selatan. Pesan dari rumah, kami jemput dan antar.
      </p>
      <div className="flex gap-3">
        <Link href="/pesan" className="press rounded-xl bg-brand px-5 py-3 font-semibold text-white">
          Pesan laundry
        </Link>
        <Link href="/masuk" className="press rounded-xl border border-line bg-surface px-5 py-3 font-semibold">
          Masuk
        </Link>
      </div>
    </main>
  );
}
