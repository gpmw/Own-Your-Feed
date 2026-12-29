import { f } from "spacepress";
import { Feed, loadFeed } from "./feed";

export const search = { view: f.text().optional() };

export default async function Home({ search: filters }: { search: { view: string | null } }) {
  const { rows, cursor } = await loadFeed();
  return (
    <main id="main" className="wrap">
      <section className="lead" aria-labelledby="title">
        <p className="kicker">Community journal</p>
        <h1 id="title">Own Your <em>Feed</em></h1>
        <p className="subtitle">Photos, updates, and stories from contributors.</p>
      </section>
      <Feed posts={rows} cursor={cursor || undefined} compact={filters.view === "compact"} />
    </main>
  );
}
