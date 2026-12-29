import { useFormState } from "spacepress/app";
import { f } from "spacepress";
import { db } from "spacepress/server";
import { addSender, deleteDispatch, revokeSender, syncInbox } from "../../actions";
import { inboxConfigured, inboxDomain } from "../../receive";
import { MAX_PHOTOS } from "../../mail-images";

export const access = "admin";
export const metadata = { title: "Manage feed | Own Your Feed" };
export const search = { after: f.text().optional() };

export default async function ManageFeed({ search: filters }: { search: { after: string | null } }) {
  const domain = inboxDomain();
  const configured = inboxConfigured();
  const contributors = await db.senders.list({ where: { enabled: true }, orderBy: { id: "desc" }, limit: 100 });
  const inbox = await db.syncState.get({ key: "resend" });
  const add = useFormState(addSender);
  const revoke = useFormState(revokeSender);
  const sync = useFormState(syncInbox);
  const removal = useFormState(deleteDispatch);
  const after = filters.after || "";
  const posts = after
    ? await db.dispatches.paginate({
      cursor: after,
      where: { ready: true },
      columns: { id: true, title: true, received: true },
      orderBy: { received: "desc", id: "desc" },
      limit: 20,
    })
    : await db.dispatches.paginate({
      where: { ready: true },
      columns: { id: true, title: true, received: true },
      orderBy: { received: "desc", id: "desc" },
      limit: 20,
    });
  return (
    <main id="main" className="wrap desk">
      <p className="kicker">Club administration</p>
      <h1>Manage feed</h1>
      <section className="panel" aria-labelledby="inbox-title">
        <h2 id="inbox-title">Email inbox</h2>
        <p className="status"> {configured ? "Resend credentials are configured." : "Email intake needs a Resend inbox domain and API key."}</p>
        {!configured && <p>Add <code>RESEND_INBOX_DOMAIN</code> and the secret <code>RESEND_API_KEY</code> in this Space’s Variables settings.</p>}
        {inbox && <p>Last checked <time dateTime={inbox.checked}>{inbox.checked.slice(0, 10)} at {inbox.checked.slice(11, 16)} UTC</time>. {inbox.summary}</p>}
        {configured && <form action={syncInbox}><button type="submit">Check inbox now</button></form>}
        {sync.result && <p role="status">Inbox check queued. Refresh to see the result.</p>}
        {sync.error && <p role="alert">{sync.error.message}</p>}
      </section>
      <section className="panel" aria-labelledby="contributors">
        <h2 id="contributors">Approved contributors</h2>
        <p>Give each contributor their own intake address privately. Ask them to send from their approved address, with a subject, plain-text caption, and up to {MAX_PHOTOS} JPEG or PNG attachments of up to 2 MiB each.</p>
        <form action={addSender}>
          <label>Contributor email<input name="email" type="email" maxLength={191} required /></label>
          <label>Feed display name<input name="label" type="text" maxLength={70} required /></label>
          <button type="submit">Approve contributor</button>
        </form>
        {add.error && <p role="alert">{add.error.message}</p>}
        {add.result && <p role="status">Contributor approved.</p>}
        {revoke.error && <p role="alert">{revoke.error.message}</p>}
        {revoke.result && <p role="status">Contributor disabled. Their intake address has been revoked.</p>}
        {contributors.length > 0 ? (
          <ul className="sender-list">
            {contributors.map((sender) => (
              <li key={sender.id}>
                <div><p><strong>{sender.label}</strong> · {sender.email}</p>{configured && <p>Intake address <code>{sender.alias}@{domain}</code></p>}</div>
                <form action={revokeSender}>
                  <input name="email" type="hidden" value={sender.email} />
                  <button type="submit" aria-label={`Disable ${sender.label}`}>Disable</button>
                </form>
              </li>
            ))}
          </ul>
        ) : <p>No contributors approved yet.</p>}
      </section>
      <section className="panel" aria-labelledby="manage-dispatches">
        <h2 id="manage-dispatches">Manage dispatches</h2>
        {removal.result && <p role="status">Dispatch deleted.</p>}
        {removal.error && <p role="alert">{removal.error.message}</p>}
        {posts.rows.length === 0 ? <p>No dispatches to manage.</p> : (
          <ul className="sender-list dispatch-manager">
            {posts.rows.map((post) => (
              <li key={post.id}>
                <div><strong>{post.title}</strong> · <time dateTime={post.received}>{post.received.slice(0, 10)}</time></div>
                <form action={deleteDispatch}>
                  <input type="hidden" name="id" value={post.id} />
                  <label className="delete-confirmation">
                    <input type="checkbox" name="confirm" value="yes" required />
                    Delete this dispatch and its photos permanently
                  </label>
                  <button type="submit" aria-label={`Delete dispatch: ${post.title}`}>Delete dispatch</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        {posts.cursor && <a href={`/manage/?after=${encodeURIComponent(posts.cursor)}#manage-dispatches`}>Older dispatches →</a>}
      </section>
    </main>
  );
}
