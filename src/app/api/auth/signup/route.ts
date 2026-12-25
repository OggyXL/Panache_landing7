import { signupInput } from "@/lib/schemas";
import { clientIp, hashPassword, startSession, underLimit } from "@/server/auth";
import { getDb } from "@/server/db";
import { body, HttpError, ok, open } from "@/server/http";

export const POST = open(async (req) => {
  const { name, email, password } = await body(req, signupInput);
  const ip = await clientIp();
  if (ip && !(await underLimit(`signup:${ip}`, 20, 60))) throw new HttpError(429, "Too many new accounts from here. Try again in an hour.");
  const [user] = await (await getDb()).query<{ id: string }>(
    "insert into users (name, email, password) values ($1, $2, $3) on conflict (email) do nothing returning id",
    [name, email, await hashPassword(password)],
  );
  if (!user) throw new HttpError(409, "There is already an account with this email. Log in instead.");
  await startSession(user.id);
  return ok({ ok: true }, 201);
});
