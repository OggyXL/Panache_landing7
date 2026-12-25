import { endSession } from "@/server/auth";
import { ok, open } from "@/server/http";

export const POST = open(async () => {
  await endSession();
  return ok();
});
