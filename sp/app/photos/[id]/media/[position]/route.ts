"use worker";

import type { RouteContext } from "../../../../../_generated/worker";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(_request: Request, { env, params }: RouteContext) {
  const id = params.id || "";
  const position = params.position || "";
  if (!/^[1-9][0-9]{0,8}$/.test(id) || !/^[0-9]$/.test(position)) {
    return new Response("Photo unavailable.", { status: 404, headers: privateHeaders });
  }
  const { data } = await env.SPACE.action("getDispatchPhoto", { id: Number(id), position: Number(position) });
  if (!data || (data.mime !== "image/jpeg" && data.mime !== "image/png") || typeof data.encoded !== "string") {
    return new Response("Photo unavailable.", { status: 404, headers: privateHeaders });
  }
  const bytes = Uint8Array.from(atob(data.encoded), (byte) => byte.charCodeAt(0));
  return new Response(bytes, { headers: { ...privateHeaders, "Content-Type": data.mime } });
}
