import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { forgotInput } from "@/lib/schemas";
import { sha, underLimit } from "@/server/auth";
import { getDb } from "@/server/db";
import { body, HttpError, ok, open } from "@/server/http";
import { sendMail } from "@/server/mail";

/** Never built from the request's Host header, which a stranger could set to their own site. */
function siteUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.SMTP_URL) throw new Error("Set APP_URL so password reset links point at this site.");
  return `http://localhost:${process.env.PORT ?? 3000}`;
}

export const POST = open(async (req) => {
  const { email } = await body(req, forgotInput);
  if (!(await underLimit(`forgot:${email}`, 4, 60))) throw new HttpError(429, "A link was requested several times already. Try again in an hour.");
  const base = siteUrl();
  // Runs after the reply, so its timing does not reveal whether the account exists.
  after(async () => {
    const db = await getDb();
    const [user] = await db.query<{ id: string }>("select id from users where email = $1", [email]);
    if (!user) return;
    const token = randomBytes(32).toString("base64url");
    await db.query("delete from resets where expires < now()");
    await db.query(`insert into resets (hash, "userId", expires) values ($1, $2, now() + interval '1 hour')`, [sha(token), user.id]);
    await sendMail(
      email,
      "Reset your WearWise password",
      `Open this link within an hour to choose a new password:\n\n${base}/reset?token=${token}\n\nIf you didn't ask for this, you can ignore this email.`,
    );
  });
  return ok();
});
