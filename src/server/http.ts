import { ZodError, type ZodType } from "zod";
import { currentUserId } from "./auth";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Reads a JSON body and checks it. */
export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "That request could not be read");
  }
  return schema.parse(json);
}

/** Blocks other sites from sending requests with the visitor's cookie. */
function checkOrigin(req: Request) {
  if (req.method === "GET") return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== host)) throw new HttpError(403, "Request blocked");
}

function failure(e: unknown) {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  if (e instanceof ZodError) {
    const issue = e.issues[0];
    return Response.json({ error: issue?.message ?? "Check the details", field: issue?.path.join(".") }, { status: 400 });
  }
  console.error(e);
  return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
}

type Ctx<P> = { params: Promise<P> };

export const open =
  <P,>(fn: (req: Request, params: P) => Promise<Response>) =>
  async (req: Request, ctx: Ctx<P>) => {
    try {
      checkOrigin(req);
      return await fn(req, await ctx.params);
    } catch (e) {
      return failure(e);
    }
  };

/** Same as `open`, for signed-in visitors only. */
export const secured = <P,>(fn: (req: Request, userId: string, params: P) => Promise<Response>) =>
  open<P>(async (req, params) => {
    const userId = await currentUserId();
    if (!userId) throw new HttpError(401, "Log in to continue");
    return fn(req, userId, params);
  });

export const ok = (data: unknown = { ok: true }, status = 200) => Response.json(data, { status });
