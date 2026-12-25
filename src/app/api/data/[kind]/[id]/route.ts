import { z } from "zod";
import { body, HttpError, ok, secured } from "@/server/http";
import { deleteRow, isKind, updateRow, type Kind } from "@/server/repo";

type P = { kind: string; id: string };
function check({ kind, id }: P): { kind: Kind; id: string } {
  if (!isKind(kind) || !z.uuid().safeParse(id).success) throw new HttpError(404, "Not found");
  return { kind, id };
}

export const PATCH = secured<P>(async (req, userId, params) => {
  const { kind, id } = check(params);
  return ok(await updateRow(kind, userId, id, await body(req, z.unknown())));
});
export const DELETE = secured<P>(async (_req, userId, params) => {
  const { kind, id } = check(params);
  await deleteRow(kind, userId, id);
  return ok();
});
