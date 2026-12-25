import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getDb } from "./db";

const COOKIE = "wearwise_session";
const DAYS = 60;
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, key) => (e ? reject(e) : resolve(key))),
  );
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}.${(await derive(password, salt)).toString("base64")}`;
}
const DUMMY = `${Buffer.alloc(16).toString("base64")}.${Buffer.alloc(32).toString("base64")}`;
/** With no stored hash it still does the work, so timing does not reveal which emails exist. */
export async function verifyPassword(password: string, stored: string | undefined) {
  const [salt, key] = (stored ?? DUMMY).split(".").map((s) => Buffer.from(s, "base64"));
  return timingSafeEqual(await derive(password, salt), key) && !!stored;
}

export async function startSession(userId: string) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  await db.query("delete from sessions where expires < now()");
  await db.query(`insert into sessions (hash, "userId", expires) values ($1, $2, now() + interval '${DAYS} days')`, [sha(token), userId]);
  const h = await headers();
  const secure = h.get("x-forwarded-proto")?.startsWith("https") || !!process.env.APP_URL?.startsWith("https");
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: DAYS * 86400 });
}

export async function currentUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db.query<{ userId: string }>('select "userId" from sessions where hash = $1 and expires > now()', [sha(token)]);
  return row?.userId ?? null;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await getDb()).query("delete from sessions where hash = $1", [sha(token)]);
  jar.delete(COOKIE);
}

/** Records an attempt and reports whether the key is still under its limit. */
export async function underLimit(key: string, max: number, minutes: number) {
  const db = await getDb();
  await db.query("delete from attempts where at < now() - interval '1 day'");
  return db.tx(async (q) => {
    // One at a time per key, so guesses sent in parallel are all counted.
    await q.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [key]);
    const [{ n }] = await q.query<{ n: number }>("select count(*)::int as n from attempts where key = $1 and at > now() - make_interval(mins => $2::int)", [
      key,
      minutes,
    ]);
    if (n >= max) return false;
    await q.query("insert into attempts (key) values ($1)", [key]);
    return true;
  });
}
export const clearLimit = async (key: string) => (await getDb()).query("delete from attempts where key = $1", [key]);
export async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? null;
}
