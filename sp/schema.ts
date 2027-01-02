import { f, table } from "spacepress";

const ownerOnly = { read: "admin", create: "admin", update: "admin", delete: "admin" } as const;

export const senders = table({
  email: f.text().max(191).unique(),
  label: f.text().max(70),
  alias: f.text().max(48).unique(),
  enabled: f.boolean().default(true),
}, { access: ownerOnly });

export const dispatches = table({
  receipt: f.text().max(64).unique().access({ read: "admin" }),
  contributor: f.text().max(70),
  title: f.text().max(140),
  body: f.text().max(6000),
  received: f.text().max(35),
  sent: f.text().max(35).optional(),
  photoCount: f.integer().default(0),
  ready: f.boolean().default(false),
  withdrawn: f.boolean().default(false).access({ read: "admin" }),
}, {
  access: {
    read: ({ user }) => user?.role === "admin" ? true : { ready: true },
    create: "admin",
    update: "admin",
    delete: "admin",
  },
});

export const syncState = table({
  key: f.text().max(24).unique(),
  checked: f.text().max(35),
  summary: f.text().max(200),
  cursor: f.text().max(64),
  batch: f.integer().default(0),
}, { access: ownerOnly });

export const dispatchPhotos = table({
  dispatchId: f.integer(),
  position: f.integer(),
  src: f.text(),
  width: f.integer(),
  height: f.integer(),
}, { softDelete: false, access: ownerOnly })
  .index(["dispatchId", "position"], { unique: true });

export const dispatchLikes = table({
  dispatchId: f.integer(),
  browserToken: f.text().max(36),
}, { softDelete: false, access: ownerOnly })
  .index(["dispatchId", "browserToken"], { unique: true });
