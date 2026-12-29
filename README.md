# Own Your Feed

Own Your Feed turns emails from approved contributors into a community photo feed. Readers can switch between Full and Compact views, browse swipeable galleries, and open web links in captions. The site runs on Spacefast’s SpacePress runtime. GitHub holds the source, and Resend receives submissions.

The owner uses **Manage feed**, the starter’s Pit Desk, to approve contributors, check the inbox, and delete posts. Contributors submit by email without an app account.

## Option 1. Set up with an agent

Create or select a private Spacefast Space, then give an agent access to this repository. Copy the prompt below and replace the bracketed values.

```text
Set up Own Your Feed in my Spacefast Space.

Repository: [GitHub URL or local checkout path]
Source branch or commit: [branch or commit, such as main]
Destination Space: [Spacefast URL or team and Space slug]

Use this repository at the specified revision as the source of truth.
Read SETUP.md and inspect the project before changing anything. Confirm
the exact Space and team. Use Spacefast’s supported GitHub connection
or source import workflow for that Space. If I need to authorize the
GitHub connection, guide me through it. Preserve the Space’s existing
access settings. Check whether connecting or building would deploy to
Live before taking either action, and use a preview-only workflow.

Follow SETUP.md to configure Resend inbound email. Set
RESEND_INBOX_DOMAIN to the Resend-provided receiving domain, and help me
enter RESEND_API_KEY in that Space’s Variables as a server-side secret.
Use Spacefast’s secure secret form or dashboard for the key. Never ask
me to paste it in chat or put it in git, source files, commands, or logs.

Preserve approved-sender email intake, Full and Compact views, photo
galleries, caption links, and admin contributor management, inbox sync,
and post deletion. Build a private preview from the exact source. Verify
the feed, admin access, and email intake with a dedicated test inbox and
sample content. If a test inbox is unavailable, report that gap. Share
the preview link and the checks you completed.

Stop at the verified preview. Ask for my explicit approval before any
production deployment, including a push or action that would auto-deploy
to Live.
```

## Option 2. Install manually from GitHub into Spacefast

1. **Put the starter in a private GitHub repository.** Unzip the starter and add the contents of the `own-your-feed` folder at the repository root, including `spacefast.config.ts`, `sp/`, `.gitignore`, and the blank `.env.example`. Use `main` or your chosen production branch.
2. **Create a private Space.** Choose the Spacefast team that should own the site and make sure you can sign in as the Space’s app admin. Check that **Share** shows **Private**.
3. **Connect the repository.** Open **Versions → Connect Git → Connect GitHub** in the Space. Pick the GitHub App installation and repository, then select **Connect Repository**. If the repository is missing, use **Add Repositories** to grant the GitHub App access to that repository. Confirm the repository root and production branch in the connection settings. For manual releases, turn off **Build main on push** (or the equivalent switch for your production branch). [Spacefast Git setup](https://spacefast.com/docs/git/#connect-a-github-repository)
4. **Build a preview from GitHub.** With the Spacefast CLI installed, sign in with `sf login` and run the command below. Replace `YOUR_SPACE_SLUG` and change `main` if your source branch has another name. Open the ready preview from **Versions** and follow the Resend setup below before testing submissions. [Spacefast Git CLI reference](https://spacefast.com/docs/cli/reference/git/)
5. **Test and promote.** Check the feed and admin permissions on the private preview. Then promote the verified version to Live. The live database starts with its own records, so approve the real contributors in **Manage feed** on Live. [Spacefast previews and promotion](https://spacefast.com/docs/channels/)

```sh
sf git build --space YOUR_SPACE_SLUG --ref main --target preview --wait
```

## Set up Resend receiving

1. In a dedicated Resend account or team, go to **Emails → Receiving**. Open the inbound-address menu and copy the domain portion of the Resend-provided address, in the form `<id>.resend.app`. The starter polls the Receiving API, so a webhook and an outbound sending domain are unnecessary. [Resend inbound setup](https://resend.com/blog/inbound-emails)
2. In Resend **API Keys**, create a **Full access** key for that dedicated account. The importer reads emails and attachments, which a Sending access key cannot do. [Resend key permissions](https://resend.com/docs/dashboard/api-keys/permissions)
3. In the Space’s **Variables** settings, save `RESEND_INBOX_DOMAIN` with only the domain, without an email address or URL scheme. Save `RESEND_API_KEY` as a server-side **Secret**. Apply any pending runtime changes, then check that **Manage feed** shows the inbox as configured. Keep real values in the Space’s settings and the repo’s `.env.example` blank. [Spacefast variables and secrets](https://spacefast.com/docs/environment-variables/)

Preview databases are isolated, but the importer can still reach the Resend account configured for that preview. Use a dedicated test inbox and sample messages while testing. [Spacefast preview data](https://spacefast.com/docs/guides/preview-data/)

## Add contributors and readers

1. Sign in as the app admin and open **Manage feed** in the header. Under **Approved contributors**, enter the person’s exact **Contributor email** and the **Feed display name** that readers should see.
2. Select **Approve contributor**. After the inbox is configured, their row displays a unique **Intake address**. Copy the complete address and send it privately to that person. They must send from the approved email to their own intake address.
3. Have them send a test message. Select **Check inbox now**, then refresh to check the result and confirm the post and photos appear. The inbox also checks automatically every ten minutes and processes messages in batches.
4. If that person also needs to read a private feed, invite them separately from the Space’s **Share** panel with **Can view** access. Approving a sender enables email submissions. The separate viewer invitation controls access to the website. [Spacefast viewer invitations](https://spacefast.com/docs/share/people/)

Eligible emails post automatically. An admin can disable a sender or confirm deletion of a post in **Manage feed**. Deletion removes the text and photos and keeps a receipt marker to prevent the same email from posting again.

### Message to send a contributor

```text
Hi [name],

Your private submission address is [assigned intake address].
Send to it from [approved sending email]. The email subject
becomes the post title, and your plain-text message becomes
the caption.

You can attach up to 10 JPEG or PNG photos, up to 2 MiB
each. Include a caption or at least one photo. Your post
will appear after the inbox checks for new mail.

Please keep this address private. Thanks!
```

## Before a public release

- **Include the license.** Keep the [MIT License](LICENSE) at the repository root when publishing the starter.
- **Keep secrets and private data outside GitHub.** Keep the real API key, contributor addresses, sample emails, database exports, and deployment bindings out of the repository.
- **Set the audience deliberately.** Test the feed privately, including a multi-photo post and the signed-out block on `/manage/`. Change the Space’s audience only when the feed is ready for public readers. Management stays restricted to app admins.
- **Know the starter’s scope.** It includes inbound email submissions and admin management. Contributor editing, delegated moderation, and outbound sign-in email are outside this release.

See [SETUP.md](SETUP.md) for local validation and the direct-upload alternative, and [CHANGELOG.md](CHANGELOG.md) for the source baseline.
