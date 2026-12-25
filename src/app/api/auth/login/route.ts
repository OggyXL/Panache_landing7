import { loginInput } from "@/lib/schemas";
import { clearLimit, clientIp, startSession, underLimit, verifyPassword } from "@/server/auth";
import { getDb } from "@/server/db";
import { body, HttpError, ok, open } from "@/server/http";

export const POST = open(async (req) => {
  const { email, password } = await body(req, loginInput);
  // Generous, because a whole office or mobile network can share one address.
  const ip = await clientIp();
  if (ip && !(await underLimit(`login-ip:${ip}`, 100, 15))) throw new HttpError(429, "Too many tries from here. Wait 15 minutes.");
  const key = `login:${email}`;
  if (!(await underLimit(key, 10, 15))) throw new HttpError(429, "Too many tries. Wait 15 minutes, or reset your password.");
  const [user] = await (await getDb()).query<{ id: string; password: string }>("select id, password from users where email = $1", [email]);
  if (!(await verifyPassword(password, user?.password))) throw new HttpError(401, "Email or password is wrong");
  await clearLimit(key);
  await startSession(user.id);
  return ok();
});
