import { cron, job } from "spacepress";
import { MAX_BYTES, MAX_PHOTOS, cleanPhoto, type DispatchPhoto } from "./mail-images";

const API = "https://api.resend.com/emails/receiving";
const INBOX_DOMAIN = /^[a-z0-9-]+\.resend\.app$/;
const MESSAGE_ID = /^[a-f0-9-]{36}$/i;
const PAGE_SIZE = 5;
const SENDERS_PER_BATCH = 20;
const CHECKPOINT = "resend";
export const INBOX_JOB_KEY = "feed-inbox";

export function inboxDomain() {
  const domain = (process.env.RESEND_INBOX_DOMAIN || "").trim().toLowerCase();
  return INBOX_DOMAIN.test(domain) ? domain : "";
}

type Message = {
  id: string;
  from: string;
  to: string[];
  created_at: string;
  headers?: Record<string, string> | null;
  subject: string;
  text?: string | null;
  attachments?: { id: string; content_type: string; content_disposition?: string }[];
};

// Resend normalizes email headers into a map. Accept a single top-level Date.
export function senderEmailDate(headers: Message["headers"], receiptTime: number): string | null {
  if (!headers || typeof headers !== "object") return null;
  let value = "";
  let found = false;
  for (const name of Object.keys(headers)) {
    if (name.toLowerCase() !== "date") continue;
    const candidate = headers[name];
    if (found || typeof candidate !== "string" || candidate.length > 256) return null;
    found = true;
    value = candidate.replace(/\r\n[ \t]+/g, " ").trim();
  }

  // Parse the common RFC 5322 form with an explicit numeric time zone.
  const parts = value.match(/^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),[ \t]+)?(\d{1,2})[ \t]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[ \t]+(\d{4})[ \t]+(\d{2}):(\d{2})(?::(\d{2}))?[ \t]+([+-])(\d{2})(\d{2})(?:[ \t]+\([^()\r\n]*\))?$/i);
  if (!parts) return null;
  if (Number(parts[3]) < 1900 || Number(parts[8]) > 23 || Number(parts[9]) > 59) return null;
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const month = String(months.indexOf(parts[2].toLowerCase()) + 1).padStart(2, "0");
  const calendar = parts[3] + "-" + month + "-" + parts[1].padStart(2, "0") +
    "T" + parts[4] + ":" + parts[5] + ":" + (parts[6] || "00");
  const date = new Date(calendar + "Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 19) !== calendar) return null;
  const offset = (Number(parts[8]) * 60 + Number(parts[9])) * (parts[7] === "+" ? 1 : -1);
  const sentTime = date.getTime() - offset * 60 * 1000;

  // Keep sender clock errors and deliberately misleading dates out of the feed.
  const day = 24 * 60 * 60 * 1000;
  if (sentTime > receiptTime + day || sentTime < receiptTime - 30 * day) return null;
  return new Date(sentTime).toISOString();
}

type Attachment = {
  id: string;
  size: number;
  content_type: string;
  content_disposition?: string;
  download_url: string;
};

function address(field: string): string {
  if (typeof field !== "string" || /[\r\n]/.test(field)) return "";
  const value = field.trim().toLowerCase();
  const angle = value.match(/^[^<>]*<([^<>]+)>$/);
  const mailbox = angle ? angle[1].trim() : value;
  return /^[^\s@<>,";]+@[^\s@<>,";]+\.[^\s@<>,";]+$/.test(mailbox) ? mailbox : "";
}

function safeText(value: string, limit: number): string {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, "[email removed]")
    .trim().slice(0, limit);
}

async function resend(url: string, token: string) {
  const result = await fetch(url, { headers: { Authorization: "Bearer " + token }, redirect: "error" });
  if (!result.ok) throw new Error("Resend returned HTTP " + result.status + ".");
  return result.json();
}

async function images(id: string, attachments: Message["attachments"], key: string): Promise<DispatchPhoto[]> {
  if (!attachments || !attachments.length) return [];
  const listing = await resend(API + "/" + id + "/attachments?limit=20", key) as { data: Attachment[] };
  const files = listing.data as Attachment[];
  const photos: DispatchPhoto[] = [];
  for (const item of files) {
    if (photos.length >= MAX_PHOTOS) break;
    if (!MESSAGE_ID.test(item.id) ||
        !Number.isInteger(item.size) || item.size <= 0 || item.size > MAX_BYTES ||
        (item.content_type !== "image/jpeg" && item.content_type !== "image/png")) continue;
    const path = id + "/attachments/" + item.id + "?";
    if (typeof item.download_url !== "string" ||
        (!item.download_url.startsWith("https://cdn.resend.app/" + path) &&
         !item.download_url.startsWith("https://cdn.resend.app/receiving/" + path))) continue;
    const download = await fetch(item.download_url, { redirect: "error" });
    if (!download.ok) throw new Error("Resend photo could not be downloaded.");
    const body = await download.arrayBuffer();
    if (body.byteLength !== item.size) continue;
    const photo = cleanPhoto(body, item.content_type);
    if (photo) photos.push(photo);
  }
  return photos;
}

export function inboxConfigured() {
  return Boolean(inboxDomain() && process.env.RESEND_API_KEY);
}

export const receiveDispatches = job({ retries: 0 }, async ({ db }, _input: { source: string }) => {
  const domain = inboxDomain();
  const token = process.env.RESEND_API_KEY;
  const state = await db.syncState.get({ key: CHECKPOINT });
  let next = state?.cursor || "";
  let batch = state?.batch || 0;
  let summary = "Resend has not been configured.";
  if (domain && token) {
    const approved = await db.senders.list({ where: { enabled: true }, orderBy: { id: "asc" }, limit: 100 });
    summary = "No contributors are enabled.";
    if (approved.length > 0) {
      try {
        const batches = Math.ceil(approved.length / SENDERS_PER_BATCH);
        if (batch >= batches) {
          batch = 0;
          next = "";
        }
        const selected = approved.slice(batch * SENDERS_PER_BATCH, (batch + 1) * SENDERS_PER_BATCH);
        const to = selected.map((entry) => entry.alias + "@" + domain).join(",");
        const cursor = MESSAGE_ID.test(next) ? "&after=" + next : "";
        const page = await resend(API + "?limit=" + PAGE_SIZE + "&to=" + encodeURIComponent(to) + cursor, token) as { data: Message[]; has_more: boolean };
        const messages = page.data;
        let created = 0;
        for (const message of messages) {
          if (!MESSAGE_ID.test(message.id)) continue;
          const sender = selected.find((entry) => entry.email === address(message.from) &&
            message.to.some((recipient) => address(recipient) === entry.alias + "@" + domain));
          if (!sender) continue;
          const existing = await db.dispatches.get({ receipt: message.id });
          if (existing?.ready || existing?.withdrawn) continue;
          const details = await resend(API + "/" + message.id, token) as Message;
          if (address(details.from) !== sender.email || !details.to.some((recipient) =>
            address(recipient) === sender.alias + "@" + domain)) continue;
          const title = safeText(details.subject || "", 140);
          const body = safeText(details.text || "", 6000);
          const photos = await images(message.id, details.attachments, token);
          if (!body && !photos.length) continue;
          const received = new Date(message.created_at);
          if (!Number.isFinite(received.getTime())) continue;
          const post = existing ?? await db.dispatches.create({
            receipt: message.id,
            contributor: sender.label,
            title: title || "Untitled dispatch",
            body,
            received: received.toISOString(),
            sent: senderEmailDate(details.headers, received.getTime()),
            photoCount: 0,
            ready: false,
          });
          for (let position = 0; position < photos.length; position++) {
            const photo = photos[position];
            if (!photo) continue;
            const saved = await db.dispatchPhotos.get({ dispatchId: post.id, position });
            if (!saved) await db.dispatchPhotos.create({ dispatchId: post.id, position, src: photo.src, width: photo.width, height: photo.height });
          }
          await db.dispatches.update(post.id, { photoCount: photos.length, ready: true });
          created++;
        }
        next = page.has_more && messages.length ? (messages[messages.length - 1]?.id || "") : "";
        if (!next) batch = (batch + 1) % batches;
        summary = created === 1 ? "Imported one dispatch." : "Imported " + created + " dispatches.";
        if (next) summary += " More messages will be checked on the next run.";
      } catch {
        summary = "The inbox check could not finish. Check Resend credentials and try again.";
      }
    }
  }
  const record = { checked: new Date().toISOString(), summary, cursor: next, batch };
  if (state) await db.syncState.update(state.id, record);
  else await db.syncState.create({ key: CHECKPOINT, ...record });
});

export const scheduledInboxCheck = cron("*/10 * * * *", async () => {
  await receiveDispatches.enqueue({ source: "scheduled" }, { key: INBOX_JOB_KEY });
});
