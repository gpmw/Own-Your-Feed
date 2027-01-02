import { mutation, query } from "spacepress";
import { HttpError } from "spacepress/server";
import { INBOX_JOB_KEY, receiveDispatches } from "./receive";
import { MAX_BYTES, MAX_PHOTOS } from "./mail-images";

export const addSender = mutation({ access: "admin" }, async ({ db }, input: { email: string; label: string }) => {
  const email = input.email.trim().toLowerCase();
  const label = input.label.trim();
  if (email.length > 191 || !/^[^\s@<>,";]+@[^\s@<>,";]+\.[^\s@<>,";]+$/.test(email)) {
    throw new HttpError(422, "invalid_email", "Enter a single email address.", "/email");
  }
  if (!label || label.length > 70 || /[@\r\n]/.test(label)) {
    throw new HttpError(422, "invalid_label", "Enter a display name without an email address.", "/label");
  }
  const saved = await db.senders.get({ email });
  if (saved?.enabled) throw new HttpError(409, "sender_exists", "This sender is already approved.", "/email");
  if (await db.senders.count({ where: { enabled: true } }) >= 100) {
    throw new HttpError(409, "sender_limit", "Disable an existing contributor before adding another.");
  }
  const alias = "feed-" + crypto.randomUUID().replace(/-/g, "");
  if (saved) await db.senders.update(saved.id, { label, alias, enabled: true });
  else await db.senders.create({ email, label, alias });
  return { ok: true };
});

export const revokeSender = mutation({ access: "admin" }, async ({ db }, input: { email: string }) => {
  const sender = await db.senders.get({ email: input.email.trim().toLowerCase() });
  if (sender && sender.enabled) await db.senders.update(sender.id, { enabled: false });
  return { ok: true };
});

export const syncInbox = mutation({ access: "admin", rateLimit: "2/min" }, async () => {
  await receiveDispatches.enqueue({ source: "manual" }, { key: INBOX_JOB_KEY });
  return { ok: true };
});

export const getDispatchPhoto = query({ access: "anyone", agents: false }, async ({ db }, { id, position }: { id: number; position: number }) => {
  if (!Number.isInteger(id) || id < 1 || id > 999999999 ||
      !Number.isInteger(position) || position < 0 || position >= MAX_PHOTOS) return null;
  const dispatch = await db.dispatches.get(id);
  if (!dispatch || !dispatch.ready) return null;
  if (position >= dispatch.photoCount) return null;
  const photo = await db.system.dispatchPhotos.get({ dispatchId: id, position });
  const src = photo?.src || "";
  const mime = src.startsWith("data:image/jpeg;base64,") ? "image/jpeg" :
    src.startsWith("data:image/png;base64,") ? "image/png" : "";
  if (!mime) return null;
  const encoded = src.slice(src.indexOf(",") + 1);
  if (!encoded || encoded.length > 4 * Math.ceil(MAX_BYTES / 3)) return null;
  return { mime, encoded };
});

export const addDispatchLike = mutation(
  { access: "anyone", agents: false, rateLimit: "15/min" },
  async ({ db }, input: { id: number; browserToken: string; liked?: boolean }) => {
    const id = input.id;
    if (!Number.isInteger(id) || id < 1 || id > 999999999 ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(input.browserToken)) {
      throw new HttpError(422, "invalid_like", "Invalid like request.");
    }
    const post = await db.dispatches.get(id);
    if (!post || !post.ready) throw new HttpError(404, "dispatch_not_found", "Dispatch unavailable.");
    const key = { dispatchId: id, browserToken: input.browserToken };
    const matches = await db.system.dispatchLikes.list({ where: key, columns: { id: true }, limit: 1 });
    const previous = matches[0];
    const liked = input.liked !== false;
    if (liked && !previous) {
      await db.system.dispatchLikes.create(key);
    }
    if (!liked && previous) {
      await db.system.dispatchLikes.delete(previous.id);
    }
    const count = await db.system.dispatchLikes.count({ where: { dispatchId: id } });
    return { count, liked };
  },
);

export const deleteDispatch = mutation(
  { access: "admin", rateLimit: "10/min", destructive: true, agents: false },
  async ({ db }, input: { id: number; confirm?: string }) => {
    if (!Number.isInteger(input.id) || input.id < 1 || input.id > 999999999 || input.confirm !== "yes") {
      throw new HttpError(422, "delete_confirmation_required", "Select a dispatch and confirm its deletion.", "/confirm");
    }
    const post = await db.dispatches.get(input.id);
    if (!post) throw new HttpError(404, "dispatch_not_found", "Dispatch unavailable.");
    if (!post.ready && !post.withdrawn) {
      throw new HttpError(409, "dispatch_in_progress", "Wait until this dispatch finishes importing.");
    }
    if (!post.withdrawn) {
      await db.dispatches.update(post.id, {
        title: "",
        body: "",
        contributor: "",
        received: "",
        sent: null,
        ready: false,
        photoCount: 0,
        withdrawn: true,
      });
    }
    let photos = await db.dispatchPhotos.list({ where: { dispatchId: post.id }, columns: { id: true }, limit: 20 });
    while (photos.length > 0) {
      for (const photo of photos) await db.dispatchPhotos.delete(photo.id);
      photos = await db.dispatchPhotos.list({ where: { dispatchId: post.id }, columns: { id: true }, limit: 20 });
    }
    let likes = await db.dispatchLikes.list({ where: { dispatchId: post.id }, columns: { id: true }, limit: 20 });
    while (likes.length > 0) {
      for (const like of likes) await db.dispatchLikes.delete(like.id);
      likes = await db.dispatchLikes.list({ where: { dispatchId: post.id }, columns: { id: true }, limit: 20 });
    }
    return { ok: true };
  },
);
