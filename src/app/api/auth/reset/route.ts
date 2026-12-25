import { resetInput } from "@/lib/schemas";
import { clearLimit, hashPassword, sha, startSession } from "@/server/auth";
import { getDb } from "@/server/db";
import { body, HttpError, ok, open } from "@/server/http";

export const POST = open(async (req) => {
  const { token, password } = await body(req, resetInput);
  const hash = await hashPassword(password);
  const db = await getDb();
  const user = await db.tx(async (q) => {
    const [row] = await q.query<{ userId: string }>('delete from resets where hash = $1 and expires > now() returning "userId"', [sha(token)]);
    if (!row) throw new HttpError(400, "This link has expired or was already used. Ask for a new one.");
    await q.query('delete from resets where "userId" = $1', [row.userId]);
    await q.query('delete from sessions where "userId" = $1', [row.userId]);
    const [u] = await q.query<{ id: string; email: string }>("update users set password = $2 where id = $1 returning id, email", [row.userId, hash]);
    return u;
  });
  await clearLimit(`login:${user.email}`);
  await startSession(user.id);
  return ok();
});
