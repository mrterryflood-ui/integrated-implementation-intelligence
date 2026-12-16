import { collectNews } from "../../../lib/current-evidence";

export const dynamic = "force-dynamic";

let cache:
  | { expires: number; result: Awaited<ReturnType<typeof collectNews>> }
  | undefined;
let pending: ReturnType<typeof collectNews> | undefined;

export async function GET() {
  if (!cache || cache.expires <= Date.now()) {
    const result = await (pending ??= collectNews().finally(() => {
      pending = undefined;
    }));
    cache = {
      result,
      expires: Date.now() + (result.unavailable.length ? 60_000 : 900_000),
    };
  }
  const data = cache.result;
  return Response.json(data, {
    status: data.items.length ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
