import { db } from "spacepress/server";
import { MAX_PHOTOS } from "../mail-images";
import { CopyPostLink } from "../components/copy-post-link";
import { LikePost } from "../components/like-post";

type Dispatch = {
  id: number; contributor: string; title: string; body: string; received: string; sent?: string | null; photoCount: number;
};

export function PhotoGallery({ id, title, count }: { id: number; title: string; count: number }) {
  const total = Math.min(count, MAX_PHOTOS);
  if (total === 1) {
    return <img className="dispatch-photo" src={`/photos/${id}/media/0/`} alt={`Photo from ${title}`} loading="lazy" decoding="async" />;
  }
  if (total < 2) return null;
  const positions: number[] = [];
  for (let position = 0; position < total; position++) positions.push(position);
  return (
    <ol className="photo-gallery" aria-label={`Photos from ${title}`} tabIndex={0}>
      {positions.map((position) => (
        <li className="photo-slide" id={`photo-${id}-${position + 1}`} tabIndex={-1} key={position}>
          <img src={`/photos/${id}/media/${position}/`} alt={`Photo ${position + 1} from ${title}`} loading="lazy" decoding="async" />
          <div className="photo-controls">
            {position > 0 && <a className="photo-prev" href={`#photo-${id}-${position}`}>Previous photo</a>}
            <span>{position + 1} of {total}</span>
            {position + 1 < total && <a className="photo-next" href={`#photo-${id}-${position + 2}`}>Next photo</a>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export async function loadFeed(cursor: string = "") {
  if (cursor) return db.dispatches.paginate({ cursor, where: { ready: true }, limit: 8, orderBy: { received: "desc", id: "desc" } });
  return db.dispatches.paginate({ where: { ready: true }, limit: 8, orderBy: { received: "desc", id: "desc" } });
}

type CaptionPart = { text: string; href: string };

function captionLinkTarget(value: string): string {
  if (!/^https?:\/\/[^/]/i.test(value) || /[\\<>"\u0000-\u0020\u007f]/.test(value) ||
      /%(?![0-9a-f]{2})/i.test(value)) return "";
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && url.hostname && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return "";
  }
  return "";
}

export function captionParts(body: string): CaptionPart[] {
  const parts: CaptionPart[] = [];
  let text = "";
  for (const token of body.match(/\S+|\s+/g) || []) {
    const prefix = token.match(/^[([{<"'“‘]+/)?.[0] || "";
    let candidate = token.slice(prefix.length).replace(/[.,;:!?"'”’>]+$/, "");
    // Keep balanced parentheses and brackets that are part of the URL.
    for (const pair of ["()", "[]", "{}"]) {
      const open = pair.charAt(0);
      const close = pair.charAt(1);
      while (candidate.endsWith(close) && candidate.split(close).length > candidate.split(open).length) {
        candidate = candidate.slice(0, -1);
      }
    }
    const href = captionLinkTarget(candidate);
    if (!href) {
      text += token;
      continue;
    }
    text += prefix;
    if (text) parts.push({ text, href: "" });
    parts.push({ text: candidate, href });
    text = token.slice(prefix.length + candidate.length);
  }
  if (text) parts.push({ text, href: "" });
  return parts;
}

function Caption({ body }: { body: string }) {
  return (
    <p className="caption">{captionParts(body).map((part, index) => (
      part.href
        ? <a key={index} href={part.href} target="_blank" rel="noopener noreferrer">{part.text}</a>
        : <span key={index}>{part.text}</span>
    ))}</p>
  );
}

function DispatchDate({ post }: { post: Dispatch }) {
  const date = new Date(post.sent || post.received);
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Edmonton",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return <time dateTime={local}>{local}</time>;
}

export function DispatchByline({ post }: { post: Dispatch }) {
  return <p className="kicker">{post.contributor} · <DispatchDate post={post} /></p>;
}

export function DispatchBody({ post, showPermalink = true }: { post: Dispatch; showPermalink?: boolean }) {
  const href = "/posts/" + post.id + "/";
  return (
    <>
      <PhotoGallery id={post.id} title={post.title} count={post.photoCount} />
      {post.body && <Caption body={post.body} />}
      <div className="dispatch-links">
        {post.photoCount > 0 && <a href={"/photos/" + post.id + "/"}>Open dispatch photos</a>}
        {showPermalink && <a href={href}>Open dispatch</a>}
        <CopyPostLink href={href} />
        <LikePost id={post.id} />
      </div>
    </>
  );
}

export function Feed({ posts, cursor, compact = false }: { posts: Dispatch[]; cursor?: string; compact?: boolean }) {
  return (
    <section aria-labelledby="latest" className="dispatches">
      <div className="section-heading">
        <h2 id="latest">Latest dispatches</h2>
        <div className="feed-tools">
          <span>{posts.length} shown</span>
          <a href={compact ? "?view=full#latest" : "?view=compact#latest"}>{compact ? "Full view" : "Compact view"}</a>
        </div>
      </div>
      {posts.length === 0 ? (
        <div className="empty">
          <div className="empty-mark" aria-hidden="true"><i /><i /><i /></div>
          <div><h3>No dispatches yet</h3><p>Photos and stories will appear here when approved contributors send their first dispatches.</p></div>
        </div>
      ) : (
        <div className={compact ? "entries entries-compact" : "entries"}>
          {posts.map((post) => compact ? (
            <details className="entry entry-compact" key={post.id}>
              <summary>
                {post.title}{" "}
                <span className="compact-byline">{post.contributor} · <DispatchDate post={post} /></span>
              </summary>
              <div className="entry-expanded">
                <DispatchByline post={post} />
                <DispatchBody post={post} />
              </div>
            </details>
          ) : (
            <article className="entry" key={post.id}>
              <header><DispatchByline post={post} /><h3>{post.title}</h3></header>
              <DispatchBody post={post} />
            </article>
          ))}
        </div>
      )}
      {cursor && <p className="pagination"><a href={"/dispatches/" + encodeURIComponent(cursor) + "/" + (compact ? "?view=compact#latest" : "")}>Older dispatches →</a></p>}
    </section>
  );
}
