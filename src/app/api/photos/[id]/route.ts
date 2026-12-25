import { z } from "zod";
import { HttpError, secured } from "@/server/http";
import { getPhoto } from "@/server/repo";

export const GET = secured<{ id: string }>(async (_req, userId, { id }) => {
  const photo = z.uuid().safeParse(id).success ? await getPhoto(userId, id) : null;
  if (!photo) throw new HttpError(404, "Photo not found");
  // A photo's address never points at different bytes, and only its owner may keep a copy.
  return new Response(new Uint8Array(photo.data), {
    headers: { "Content-Type": photo.mime, "Cache-Control": "private, max-age=31536000, immutable", Vary: "Cookie" },
  });
});
