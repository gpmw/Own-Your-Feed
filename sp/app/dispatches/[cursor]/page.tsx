import { f } from "spacepress";
import { Feed, loadFeed } from "../../feed";

export const search = { view: f.text().optional() };

export default async function Older({ params, search: filters }: { params: { cursor: string }; search: { view: string | null } }) {
  const { rows, cursor } = await loadFeed(params.cursor);
  const compact = filters.view === "compact";
  return (
    <main id="main" className="wrap archive">
      <p><a href={compact ? "/?view=compact#latest" : "/"}>← Latest dispatches</a></p>
      <Feed posts={rows} cursor={cursor || undefined} compact={compact} />
    </main>
  );
}
