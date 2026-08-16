import { ensureBootstrapAdmin } from "@/server/modules/users/users.service";
import { pool } from "./client";

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const passwordHash = process.env.ADMIN_PASSWORD_HASH;
  const firstName = process.env.ADMIN_FIRST_NAME ?? "Admin";
  const lastName = process.env.ADMIN_LAST_NAME ?? "Administrador";

  if (!email || !passwordHash) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD_HASH must be set to seed the admin user.");
  }

  await ensureBootstrapAdmin({ email, firstName, lastName, passwordHash });

  console.log(`Admin user ensured for ${email}.`);
  await pool.end();
}

seedAdmin().catch((error) => {
  console.error("Admin seed failed:", error);
  process.exit(1);
});
