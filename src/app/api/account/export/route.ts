import { secured } from "@/server/http";
import { getPhoto, getWardrobe } from "@/server/repo";

/** Everything the account holds as one JSON file, photos included, sent piece by piece. */
export const GET = secured(async (_req, userId) => {
  const data = await getWardrobe(userId);
  const ids = data.items.flatMap((i) => i.photoId ?? []);
  const enc = new TextEncoder();
  let n = -1;
  const stream = new ReadableStream({
    async pull(c) {
      if (n === -1) c.enqueue(enc.encode(`${JSON.stringify(data).slice(0, -1)},"photos":{`));
      else if (n < ids.length) {
        const p = await getPhoto(userId, ids[n]);
        const url = p ? `data:${p.mime};base64,${Buffer.from(p.data).toString("base64")}` : null;
        c.enqueue(enc.encode(`${n ? "," : ""}${JSON.stringify(ids[n])}:${JSON.stringify(url)}`));
      } else {
        c.enqueue(enc.encode("}}"));
        c.close();
      }
      n++;
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="wearwise-export.json"', "Cache-Control": "no-store" },
  });
});
