import type { Metadata } from "next";
import Link from "next/link";
import { AreaMap } from "@/components/landing/area-map";
import { PriceNota } from "@/components/landing/price-nota";
import { primaryButtonClass, secondaryButtonClass } from "@/components/styles";
import { BUSINESS, fullAddress, mapsUrl, whatsappLink } from "@/lib/business";
import { PAGE_DESCRIPTION, PAGE_TITLE, feeRule, headerLinkFor, jsonLd } from "@/lib/landing";
import { MIN_WEIGHT_KG } from "@/lib/pricing";
import { siteUrl } from "@/lib/site";
import { getDb } from "@/server/db";
import { getCurrentUser } from "@/server/session";
import { getPrices } from "@/server/settings";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    type: "website",
    locale: "id_ID",
    siteName: BUSINESS.name,
  },
};

const STEPS = [
  { title: "Pesan dari HP", body: "Pilih layanan, perkiraan berat dan alamat. Lokasimu dicek otomatis lewat GPS." },
  { title: "Driver menjemput", body: "Driver kami datang ke alamatmu dan membawa cucian ke tempat kami." },
  { title: "Ditimbang dan dikerjakan", body: "Karyawan menimbang cucianmu lalu mencuci atau menyetrikanya. Harga final sesuai timbangan." },
  { title: "Diantar ke rumah", body: "Driver mengantar cucian yang sudah bersih. Bayar tunai atau transfer kepada tim kami." },
];

const wrap = "mx-auto w-full max-w-5xl px-4";

export default async function Home() {
  const [user, prices] = await Promise.all([getCurrentUser(), getDb().then(getPrices)]);
  const headerLink = headerLinkFor(user);
  const fee = feeRule(prices);
  const whatsapp = whatsappLink();
  const structuredData = JSON.stringify(jsonLd(siteUrl())).replace(/</g, "\\u003c");

  const faq = [
    { q: "Minimal berapa kilo?", a: `Minimal ${MIN_WEIGHT_KG} kg per pesanan.` },
    {
      q: "Apakah harga di form sudah pasti?",
      a: "Harga di form adalah perkiraan dari berat yang kamu isi. Setelah cucian ditimbang, harga final mengikuti hasil timbangan. Ongkos jemput antar tidak berubah.",
    },
    {
      q: "Bagaimana cara membayar?",
      a: "Bayar tunai atau transfer kepada tim kami. Setelah pembayaran dicatat, pesananmu ditandai Lunas.",
    },
    {
      q: `Rumahku di luar ${fee.freeKm} km, masih bisa?`,
      a: `Bisa sampai ${fee.maxKm} km dengan ongkos ${fee.starter} ditambah ${fee.perKm} tiap km di atas ${fee.freeKm} km (sisa kurang dari 1 km dihitung 1 km). Lebih dari ${fee.maxKm} km belum bisa kami layani.`,
    },
    {
      q: "Kenapa harus mengizinkan lokasi?",
      a: "Supaya kami tahu jaraknya dan driver mudah menemukan alamatmu. Lokasimu hanya dipakai untuk pesananmu.",
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />

      <header className={`${wrap} flex items-center justify-between py-4`}>
        <Link href="/" className="text-lg font-bold text-brand">
          {BUSINESS.name}
        </Link>
        <Link
          href={headerLink.href}
          className="press flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold hover:bg-brand-wash"
        >
          {headerLink.label}
        </Link>
      </header>

      <main>
        <section className={`${wrap} grid items-center gap-10 py-10 md:grid-cols-[1.1fr_0.9fr] md:gap-14 md:py-20`}>
          <div className="space-y-6">
            <h1 className="max-w-[16ch] text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
              Laundry kiloan, dijemput dan diantar ke rumah.
            </h1>
            <p className="max-w-[48ch] text-lg text-ink-soft">
              Cuci, setrika, atau paket cuci dan setrika. Pesan dari HP, pantau statusnya sampai cucian kembali ke tanganmu.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/pesan" className={`${primaryButtonClass} sm:w-auto`}>
                Pesan laundry
              </Link>
              <a href="#area" className={secondaryButtonClass}>
                Cek area layanan
              </a>
            </div>
          </div>
          <div className="md:pl-4">
            <PriceNota prices={prices} />
          </div>
        </section>

        <section className="border-t border-line py-14 md:py-20" aria-labelledby="cara-heading">
          <div className={wrap}>
            <h2 id="cara-heading" className="text-2xl font-bold md:text-3xl">
              Cara kerjanya
            </h2>
            <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li key={step.title} className="space-y-2">
                  <span aria-hidden="true" className="font-mono text-3xl font-semibold text-nota-ink">
                    {index + 1}
                  </span>
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className="text-ink-soft">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="area" className="scroll-mt-4 border-t border-line py-14 md:py-20" aria-labelledby="area-heading">
          <div className={`${wrap} grid gap-8 md:grid-cols-2 md:items-start md:gap-12`}>
            <div className="space-y-5">
              <h2 id="area-heading" className="text-2xl font-bold md:text-3xl">
                Gratis jemput antar sampai {fee.freeKm} km
              </h2>
              <dl className="divide-y divide-line rounded-2xl border border-line bg-surface">
                <div className="flex items-baseline justify-between gap-4 p-4">
                  <dt>Sampai {fee.freeKm} km</dt>
                  <dd className="font-semibold text-ok">Gratis</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 p-4">
                  <dt className="whitespace-nowrap">
                    {fee.freeKm} sampai {fee.maxKm} km
                  </dt>
                  <dd className="text-right font-semibold">
                    {fee.starter} + {fee.perKm} tiap km
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 p-4">
                  <dt>Lebih dari {fee.maxKm} km</dt>
                  <dd className="font-semibold text-ink-soft">Belum kami layani</dd>
                </div>
              </dl>
              {fee.exampleFee && (
                <p className="text-ink-soft">
                  Contoh: rumah yang berjarak {fee.exampleDistance} dari kami membayar ongkos {fee.exampleFee}, sekali untuk jemput dan antar.
                </p>
              )}
              <p className="text-ink-soft">
                Jarak dihitung garis lurus dari lokasi kami, dan lokasimu dicek otomatis lewat GPS saat memesan. Lingkaran hijau di peta
                adalah area gratis, lingkaran putus-putus adalah batas layanan.
              </p>
            </div>
            <AreaMap />
          </div>
        </section>

        <section className="border-t border-line py-14 md:py-20" aria-labelledby="alamat-heading">
          <div className={`${wrap} space-y-5`}>
            <h2 id="alamat-heading" className="text-2xl font-bold md:text-3xl">
              Alamat kami
            </h2>
            <address className="not-italic text-lg">
              <p className="font-semibold">{BUSINESS.name}</p>
              <p className="text-ink-soft">{fullAddress()}</p>
              {BUSINESS.hours && <p className="mt-2 text-ink-soft">Jam buka: {BUSINESS.hours}</p>}
            </address>
            <div className="flex flex-col gap-3 sm:flex-row">
              <a href={mapsUrl()} target="_blank" rel="noopener noreferrer" className={secondaryButtonClass}>
                Buka di Google Maps
              </a>
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={secondaryButtonClass}>
                  Chat WhatsApp
                </a>
              )}
            </div>
          </div>
        </section>

        <section className="border-t border-line py-14 md:py-20" aria-labelledby="faq-heading">
          <div className={`${wrap} md:grid md:grid-cols-[0.4fr_0.6fr] md:gap-12`}>
            <h2 id="faq-heading" className="mb-6 text-2xl font-bold md:text-3xl">
              Pertanyaan yang sering muncul
            </h2>
            <div className="divide-y divide-line border-y border-line">
              {faq.map((item) => (
                <details key={item.q} className="group py-1">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 font-semibold [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-xl text-ink-soft transition-transform duration-200 group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="pb-4 text-ink-soft">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-brand py-14 text-white md:py-20">
          <div className={`${wrap} flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between`}>
            <h2 className="max-w-[20ch] text-2xl font-bold md:text-3xl">Cucian menumpuk? Biar kami yang jemput.</h2>
            <Link
              href="/pesan"
              className="press inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 font-semibold text-brand-strong hover:bg-brand-wash"
            >
              Pesan laundry
            </Link>
          </div>
        </section>
      </main>

      <footer className={`${wrap} py-8 text-sm text-ink-soft`}>
        <p>
          {BUSINESS.name}, {fullAddress()}
        </p>
      </footer>
    </>
  );
}
