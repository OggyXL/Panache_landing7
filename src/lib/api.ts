export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public field?: string,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  const json = body === undefined || body instanceof Blob ? undefined : JSON.stringify(body);
  try {
    res = await fetch(`/api/${path}`, {
      method,
      ...(body instanceof Blob
        ? { body, headers: { "Content-Type": body.type } }
        : json !== undefined
          ? // Small saves finish even if the page is closed straight after. Browsers cap these at 64 KB.
            { body: json, headers: { "Content-Type": "application/json" }, keepalive: json.length < 20_000 }
          : {}),
    });
  } catch {
    throw new ApiError("You seem to be offline. Nothing was saved.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error ?? "Something went wrong. Try again.", res.status, data?.field);
  return data as T;
}
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
