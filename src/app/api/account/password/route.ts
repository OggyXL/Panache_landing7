import { passwordInput } from "@/lib/schemas";
import { hashPassword, startSession, underLimit, verifyPassword } from "@/server/auth";
import { getDb } from "@/server/db";
import { body, HttpError, ok, secured } from "@/server/http";

export const POST = secured(async (req, userId) => {
  const { current, next } = await body(req, passwordInput);
  if (!(await underLimit(`confirm:${userId}`, 10, 15))) throw new HttpError(429, "Too many tries. Wait 15 minutes.");
  const db = await getDb();
  const [user] = await db.query<{ password: string }>("select password from users where id = $1", [userId]);
  if (!(await verifyPassword(current, user?.password))) throw new HttpError(403, "Your current password is wrong");
  await db.query("update users set password = $2 where id = $1", [userId, await hashPassword(next)]);
  // Signs out every other device.
  await db.query('delete from sessions where "userId" = $1', [userId]);
  await startSession(userId);
  return ok();
});
