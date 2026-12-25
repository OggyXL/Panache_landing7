import { deleteInput, profilePatch } from "@/lib/schemas";
import { endSession, underLimit, verifyPassword } from "@/server/auth";
import { getDb } from "@/server/db";
import { body, HttpError, ok, secured } from "@/server/http";
import { updateProfile } from "@/server/repo";

export const PATCH = secured(async (req, userId) => ok(await updateProfile(userId, await body(req, profilePatch))));

export const DELETE = secured(async (req, userId) => {
  const { password } = await body(req, deleteInput);
  if (!(await underLimit(`confirm:${userId}`, 10, 15))) throw new HttpError(429, "Too many tries. Wait 15 minutes.");
  const db = await getDb();
  const [user] = await db.query<{ password: string }>("select password from users where id = $1", [userId]);
  if (!(await verifyPassword(password, user?.password))) throw new HttpError(403, "That password is wrong");
  await endSession();
  await db.query("delete from users where id = $1", [userId]);
  return ok();
});
