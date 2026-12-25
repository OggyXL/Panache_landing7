import { ok, secured } from "@/server/http";
import { getWardrobe } from "@/server/repo";

export const GET = secured(async (_req, userId) => ok(await getWardrobe(userId)));
