import type { RouteRequest, RouteCtx } from "spacepress";

export const access = "anyone";

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: RouteRequest, { db }: RouteCtx) {
  const raw = request.params.id || "";
  const id = /^[1-9][0-9]{0,8}$/.test(raw) ? Number(raw) : 0;
  const post = id ? await db.dispatches.get(id) : null;
  if (!post || !post.ready) return Response.json({ error: "Dispatch unavailable." }, { status: 404, headers: noStore });

  const cookies = request.headers["cookie"] || "";
  const browserToken = cookies.match(/(?:^|;[ \t]*)__Host-oyf-like=([a-f0-9-]{36})(?:;|$)/)?.[1] || "";
  const votes = browserToken
    ? await db.system.dispatchLikes.list({ where: { dispatchId: id, browserToken }, columns: { id: true }, limit: 1 })
    : [];
  const count = await db.system.dispatchLikes.count({ where: { dispatchId: id } });
  return Response.json({ count, liked: votes.length > 0 }, { headers: noStore });
}
