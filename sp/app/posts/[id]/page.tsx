import { notFound } from "spacepress/app";
import { db } from "spacepress/server";
import { DispatchBody, DispatchByline } from "../../feed";

type Props = { params: { id: string } };

async function publishedDispatch(id: string) {
  if (!/^[1-9][0-9]{0,8}$/.test(id)) return null;
  const post = await db.dispatches.get(Number(id));
  if (!post || !post.ready) return null;
  return post;
}

export async function metadata({ params }: Props) {
  const post = await publishedDispatch(params.id);
  return { title: post?.title || "Dispatch unavailable" };
}

export default async function Post({ params }: Props) {
  const post = await publishedDispatch(params.id);
  if (!post) notFound();
  return (
    <main id="main" className="wrap archive">
      <p><a href="/">← Latest dispatches</a></p>
      <article className="entry dispatch-detail">
        <header><DispatchByline post={post} /><h1>{post.title}</h1></header>
        <DispatchBody post={post} showPermalink={false} />
      </article>
    </main>
  );
}
