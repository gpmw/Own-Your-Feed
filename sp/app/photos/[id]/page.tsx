import { db } from "spacepress/server";
import { PhotoGallery } from "../../feed";

export const metadata = { title: "Dispatch photos | Own Your Feed" };

export default async function Photos({ params }: { params: { id: string } }) {
  if (!/^[1-9][0-9]{0,8}$/.test(params.id)) return <main id="main"><p>Photos unavailable.</p></main>;
  const id = Number(params.id);
  const dispatch = await db.dispatches.get(id);
  if (!dispatch || !dispatch.ready) return <main id="main"><p>Photos unavailable.</p></main>;
  return (
    <main id="main" className="photo-page">
      <h1>{dispatch.title}</h1>
      <PhotoGallery id={dispatch.id} title={dispatch.title} count={dispatch.photoCount} />
    </main>
  );
}
