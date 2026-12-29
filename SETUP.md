# Setup and deployment

## Validate source and preview

Install the [Spacefast CLI](https://spacefast.com/docs/cli/) and run these commands from the directory containing `spacefast.config.ts`.

```sh
sf check
sf build
sf publish --target preview --dry-run
```

Use [Spacefast’s source deployment flow](https://spacefast.com/docs/local-development/) with a **new private Space**. When ready to upload, select that Space explicitly. For example, with a CLI session signed in to the intended team, replace `YOUR_NEW_SPACE` with the slug of your newly created Space and run `sf publish --space YOUR_NEW_SPACE --target preview`. The gallery uses a SpacePress Worker route for individual photos. Check the complete app in a hosted preview, where that route can run. Preview databases are isolated from Live. Provision sample records through a test inbox or use [Spacefast preview data tools](https://spacefast.com/docs/guides/preview-data/) in the exact preview version. Keep the preview private and use only example content.

## Configure mail receiving

1. Enable receiving in a dedicated Resend team or account and copy the domain portion of its provider-issued inbound address, in the form `<id>.resend.app`. This starter polls the receiving API and uses the provider-issued domain.
2. Create a Resend API key with access to read received emails and attachments. Resend currently requires a **Full access** API key for these reads. Use a dedicated account to limit what the key can access. [Resend key permissions](https://resend.com/docs/dashboard/api-keys/permissions)
3. In the new Space’s [Variables settings](https://spacefast.com/docs/environment-variables/), set `RESEND_INBOX_DOMAIN` to that domain (without an address or protocol). Save `RESEND_API_KEY` as a server-side secret. Follow the dashboard’s instructions to apply runtime changes. Keep both values out of source control.
4. Confirm that the app admin sees **Manage feed**. Approve a test sender there, use the generated intake address, and verify a test message and its photos appear. Check that an unapproved sender cannot post by using that address. Keep real contributor addresses and sample messages private.

The application uses Resend for inbound submissions only. Setup requires no outbound sender configuration, email-code login, or magic-link service. Sign in with a Spacefast admin account to manage contributors, check the inbox, or delete a post.

## Verify before going live

- Confirm signed-out access follows the Space audience. As a signed-in viewer without the admin role, verify the feed opens and `/manage/` is denied.
- Check Full and Compact views, keyboard disclosure, captions, pagination, and mobile photo swipes. For a ten-photo message, check the last photo opens.
- Confirm the manual inbox check and a scheduled run. Confirm a withdrawn test post and its media disappear and checking the inbox again does not repost it.
- Promote the verified source build when ready. Set the intended audience explicitly in the Spacefast dashboard and check the live page and admin permissions after promotion.

## Connect GitHub later

Create an empty repository and put the files from this directory at its root. Include `.gitignore` and `.env.example`. The included `spacefast.config.ts` is a reusable app manifest. Keep `.spacefast/` deployment bindings, the real `.env`, runtime variables, database exports, and sample emails outside the repository. When you want Spacefast to build from GitHub, grant the Spacefast GitHub App access to the chosen repository and connect it to the new Space. Review branch deployment settings before enabling automatic deployments. [Spacefast Git instructions](https://spacefast.com/docs/git/)
