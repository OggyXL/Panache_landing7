import { z } from "zod";
import { body, HttpError, ok, secured } from "@/server/http";
import { createRow, isKind } from "@/server/repo";

export const POST = secured<{ kind: string }>(async (req, userId, { kind }) => {
  if (!isKind(kind)) throw new HttpError(404, "Not found");
  return ok(await createRow(kind, userId, await body(req, z.unknown())), 201);
});
