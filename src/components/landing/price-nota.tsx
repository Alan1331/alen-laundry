import { BUSINESS } from "@/lib/business";
import { feeRule, priceRows } from "@/lib/landing";
import { MIN_WEIGHT_KG, type Prices } from "@/lib/pricing";

/** The hero: the same pink carbon-copy nota customers get, here carrying today's price list. */
export function PriceNota({ prices }: { prices: Prices }) {
  const rows = priceRows(prices);
  const fee = feeRule(prices);

  return (
    <div className="nota-wrap nota-print rotate-1">
      <article className="nota space-y-4 px-5 pb-9 pt-5" aria-label="Daftar harga Alen Laundry">
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="whitespace-nowrap text-lg font-semibold">{BUSINESS.name}</p>
            <p className="text-xs">
              {BUSINESS.streetLine}, {BUSINESS.district.replace("Kec. ", "")}
            </p>
          </div>
          <p className="-rotate-6 whitespace-nowrap rounded-md border-2 border-current px-1.5 py-0.5 text-xs font-semibold sm:px-2 sm:text-sm">
            Gratis antar jemput
          </p>
        </header>

        <div className="border-y border-dashed border-current py-2">
          <p className="text-sm font-semibold">Harga per kg</p>
        </div>

        <dl className="space-y-2">
          {rows.map((row) => (
            <div key={row.service} className="flex items-baseline justify-between gap-4">
              <dt>{row.label}</dt>
              <dd className="text-xl font-semibold">{row.perKg}</dd>
            </div>
          ))}
        </dl>

        <div className="space-y-1 border-t border-dashed border-current pt-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="whitespace-nowrap">Sampai {fee.freeKm} km</span>
            <span className="font-semibold">Gratis</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="whitespace-nowrap">
              {fee.freeKm} sampai {fee.maxKm} km
            </span>
            <span className="text-right font-semibold">
              {fee.starter} + {fee.perKm}/km
            </span>
          </div>
          <p className="pt-2 text-xs">Minimal {MIN_WEIGHT_KG} kg. Harga final sesuai timbangan.</p>
        </div>
      </article>
    </div>
  );
}
