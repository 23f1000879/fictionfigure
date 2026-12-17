/**
 * Change an ADMIN account's login email and/or password.
 * Run it yourself (e.g. in the Render Shell for the API service). It changes ONE admin user only.
 *
 *   ADMIN_CURRENT_EMAIL="old@example.com" \
 *   NEW_ADMIN_EMAIL="you@yourdomain.com" \
 *   NEW_ADMIN_PASSWORD="a long new password" \
 *   node scripts/set-admin-credentials.cjs
 *
 * - NEW_ADMIN_EMAIL is optional (leave it out to keep the current email).
 * - NEW_ADMIN_PASSWORD is optional (leave it out to keep the current password); min 12 characters.
 * - Add LIST_ADMINS=1 (with nothing else) to just print the admin emails, so you know which one to change.
 * Values come from environment variables so the password never appears in the repository.
 */
require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();
const fail = (msg) => { console.error("ERROR: " + msg); process.exitCode = 1; };

async function main() {
  if (process.env.LIST_ADMINS) {
    const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { email: true, phone: true, isBlocked: true } });
    console.log(`Admin accounts (${admins.length}):`);
    for (const a of admins) console.log(` - ${a.email || "(no email)"} | phone: ${a.phone || "-"}${a.isBlocked ? " | BLOCKED" : ""}`);
    return;
  }

  const current = (process.env.ADMIN_CURRENT_EMAIL || "").trim().toLowerCase();
  const newEmail = (process.env.NEW_ADMIN_EMAIL || "").trim().toLowerCase();
  const newPassword = process.env.NEW_ADMIN_PASSWORD || "";

  if (!current) return fail("Set ADMIN_CURRENT_EMAIL to the admin email you log in with today (or run with LIST_ADMINS=1).");
  if (!newEmail && !newPassword) return fail("Set NEW_ADMIN_EMAIL and/or NEW_ADMIN_PASSWORD.");
  if (newEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) return fail("NEW_ADMIN_EMAIL is not a valid email address.");
  if (newPassword && newPassword.length < 12) return fail("NEW_ADMIN_PASSWORD must be at least 12 characters.");

  const user = await prisma.user.findFirst({ where: { email: current } });
  if (!user) return fail(`No account with email ${current}.`);
  if (user.role !== "ADMIN") return fail(`${current} is not an ADMIN account; nothing changed.`);

  if (newEmail && newEmail !== current) {
    const taken = await prisma.user.findFirst({ where: { email: newEmail, NOT: { id: user.id } } });
    if (taken) return fail(`${newEmail} is already used by another account.`);
  }

  const data = {};
  if (newEmail) data.email = newEmail;
  if (newPassword) data.passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id: user.id }, data });

  console.log("Done.");
  if (newEmail) console.log(` - Login email: ${current} -> ${newEmail}`);
  if (newPassword) console.log(" - Password updated.");
  console.log("Log in at /login with the new details.");
}

main().catch((e) => fail(e.message)).finally(() => prisma.$disconnect());
