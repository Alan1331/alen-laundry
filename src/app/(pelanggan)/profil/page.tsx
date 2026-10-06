import type { Metadata } from "next";
import { logoutAction } from "@/app/actions/auth";
import { deleteAddressAction } from "@/app/actions/addresses";
import { secondaryButtonClass } from "@/components/styles";
import { listAddresses } from "@/server/addresses";
import { getDb } from "@/server/db";
import { requireCustomer } from "@/server/session";
import { AddressForm } from "./address-form";

export const metadata: Metadata = { title: "Profil | Alen Laundry" };

export default async function ProfilePage() {
  const user = await requireCustomer("/profil");
  const addresses = await listAddresses(await getDb(), user.id);

  return (
    <main className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">{user.name}</h1>
        <p className="font-mono text-sm text-ink-soft">+{user.phone}</p>
      </div>

      <section aria-labelledby="saved-heading" className="space-y-3">
        <h2 id="saved-heading" className="text-lg font-bold">
          Alamat tersimpan
        </h2>
        {addresses.length === 0 ? (
          <p className="text-ink-soft">Belum ada alamat. Simpan alamat supaya tidak perlu mengetik ulang saat memesan.</p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {addresses.map((address) => (
              <li key={address.id} className="flex items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{address.label}</p>
                  <p className="break-words text-sm text-ink-soft">{address.detail}</p>
                </div>
                <form action={deleteAddressAction}>
                  <input type="hidden" name="id" value={address.id} />
                  <button
                    type="submit"
                    aria-label={`Hapus alamat ${address.label}`}
                    className="press min-h-11 rounded-lg px-3 text-sm font-semibold text-bad hover:bg-bad-wash"
                  >
                    Hapus
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="add-heading" className="space-y-3">
        <h2 id="add-heading" className="text-lg font-bold">
          Tambah alamat
        </h2>
        <AddressForm />
      </section>

      <form action={logoutAction}>
        <button type="submit" className={`${secondaryButtonClass} w-full`}>
          Keluar
        </button>
      </form>
    </main>
  );
}
