"use client";

import { useState } from "react";

export function CopyPostLink({ href }: { href: string }) {
  const [status, setStatus] = useState("");

  async function copyLink() {
    try {
      const url = new URL(href, window.location.origin);
      await window.navigator.clipboard.writeText(url.href);
      setStatus("Link copied.");
    } catch {
      setStatus("Copy unavailable. Use the dispatch address to share.");
    }
  }

  return (
    <span className="copy-post-link">
      <button type="button" onClick={copyLink}>Copy link to share</button>
      <span role="status">{status}</span>
    </span>
  );
}
