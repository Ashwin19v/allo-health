import "dotenv/config";
import { Redis } from "@upstash/redis";

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

if (!url || !token) {
  console.error("\n❌ Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in .env\n");
  process.exit(1);
}

const redis = new Redis({ url, token });
const testKey = `healthcheck:${Date.now()}`;

try {
  const setResult = await redis.set(testKey, "ok", { ex: 10 });
  if (setResult !== "OK") {
    console.error("\n❌ SET failed:", setResult);
    process.exit(1);
  }
  const value = await redis.get(testKey);
  await redis.del(testKey);

  if (value !== "ok") {
    console.error("\n❌ GET failed after SET\n");
    process.exit(1);
  }

  console.log("\n✓ Redis REST token can read and write (SET/GET/DEL work).\n");
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error("\n❌ Redis check failed:", message);

  if (message.includes("NOPERM")) {
    console.error(`
   Your token is read-only or restricted.

   Fix in Upstash Console → your Redis database → REST API:
   • Copy UPSTASH_REDIS_REST_URL
   • Copy UPSTASH_REDIS_REST_TOKEN (NOT "Read-Only Token")
   • URL and token must be from the SAME database
`);
  }

  process.exit(1);
}
