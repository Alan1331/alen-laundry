import { seedAdmin } from "../src/server/auth";
import { getDb } from "../src/server/db";
import { seedPrices } from "../src/server/settings";

async function main() {
  const db = await getDb();

  console.log((await seedPrices(db)) ? "Harga bawaan disimpan." : "Harga sudah ada, tidak diubah.");

  const phone = process.env.ADMIN_PHONE;
  const password = process.env.ADMIN_PASSWORD;
  if (!phone || !password) {
    console.log("ADMIN_PHONE / ADMIN_PASSWORD belum diatur, admin dilewati.");
  } else {
    console.log((await seedAdmin(db, { phone, password })) ? "Admin pertama dibuat." : "Admin sudah ada, tidak diubah.");
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
