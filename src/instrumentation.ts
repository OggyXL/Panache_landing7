/** Opens the database as the server starts, so the first visitor doesn't wait for it. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { getDb } = await import("./server/db");
  await getDb().catch((e) => console.error("The database could not be opened yet:", e));
}
