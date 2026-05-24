import "dotenv/config";

const direct = process.env.DIRECT_URL ?? "";
const pooler = process.env.DATABASE_URL ?? "";

if (!direct) {
  console.error(
    "\n❌ DIRECT_URL is missing in .env\n" +
      "   Supabase → Settings → Database → Connection string → Direct connection (port 5432)\n" +
      "   Host must be db.[project-ref].supabase.co (NOT pooler.supabase.com)\n",
  );
  process.exit(1);
}

if (direct.includes("pooler.supabase.com") || direct.includes(":6543")) {
  console.error(
    "\n❌ DIRECT_URL must use the direct host (db.*.supabase.co:5432), not the pooler.\n",
  );
  process.exit(1);
}

if (pooler && !pooler.includes("pooler") && !pooler.includes(":6543")) {
  console.warn(
    "\n⚠️  DATABASE_URL looks like a direct URL. For production, use the pooler (port 6543).\n",
  );
}

console.log("✓ DIRECT_URL looks valid. Run: npm run db:push\n");
