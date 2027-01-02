"use client";

import { useEffect, useState } from "react";

type LikeState = { count: number; liked: boolean };

export function LikePost({ id }: { id: number }) {
  const [count, setCount] = useState(-1);
  const [liked, setLiked] = useState(false);
  const [pending, setPending] = useState(true);
  const [status, setStatus] = useState("");
  const route = "/posts/" + id + "/like/";

  async function refresh() {
    const response = await window.fetch(route, { cache: "no-store" });
    if (!response.ok) return null;
    const result = await response.json() as LikeState;
    setCount(result.count);
    setLiked(result.liked);
    return result.liked;
  }

  useEffect(() => {
    async function load() {
      try {
        await refresh();
      } catch {
        // Visitors can still use the Like button if this initial read fails.
      } finally {
        setPending(false);
      }
    }
    load();
  }, [id]);

  async function changeLike() {
    if (pending) return;
    const desired = !liked;
    setPending(true);
    setStatus("");
    try {
      let token = window.document.cookie.match(/(?:^|;[ \t]*)__Host-oyf-like=([a-f0-9-]{36})(?:;|$)/)?.[1] || "";
      if (!token && desired) {
        const issued = window.crypto.randomUUID();
        window.document.cookie = "__Host-oyf-like=" + issued + "; Path=/; Max-Age=31536000; Secure; SameSite=Lax";
        token = window.document.cookie.match(/(?:^|;[ \t]*)__Host-oyf-like=([a-f0-9-]{36})(?:;|$)/)?.[1] || "";
      }
      if (!token) {
        setStatus("Allow cookies to like this dispatch.");
        return;
      }
      const response = await window.fetch("/wp-json/spacepress/v1/actions/addDispatchLike", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, browserToken: token, liked: desired }),
      });
      const current = await refresh();
      if (current !== desired) throw new Error(response.ok ? "Like state changed" : "Like request failed");
      setStatus(desired ? "Like added." : "Like removed.");
    } catch {
      setStatus("Unable to update your like. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="like-post">
      <button type="button" onClick={changeLike} disabled={pending} aria-label="Like this dispatch" aria-pressed={liked}>
        {liked ? "Liked" : "Like"}{count >= 0 ? " · " + count : ""}
      </button>
      <span role="status">{status}</span>
    </span>
  );
}
