<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Goszip product and design rules

- Read `docs/DESIGN_SYSTEM.md` and `docs/PRODUCT_AND_DESIGN.md` before adding or restyling app UI.

- Keep the chat interface quiet, compact, and responsive. Use the existing charcoal surfaces, warm amber accents, restrained borders, and short transitions; avoid oversized avatars, badges, shadows, or decorative gradients.
- A member has at most one active badge (admins receive the full Admin mark from their role). Render rank marks inline before names; icons and text must remain smaller than the username. Queen uses a heart only; do not pair it with a crown. Give every rank a restrained identity animation, honor reduced motion, and keep the badge title accessible.
- Show the sidebar as a persistent column on desktop. On mobile, use a slide-over drawer with a scrim and a visible close control. Do not add a header minimize control that clears the active room or conversation.
- The root URL is the public Goszip landing page. Let members choose to enter chat or sign in; do not open authentication automatically on first visit. Confirm sign-out in an accessible dialog.
- Keep the selected sidebar tab and active chat or room in URL query parameters. Cache loaded histories in memory so switching between already-opened conversations does not repeat history requests.
- All members join the shared Lounge automatically. Public room access and private room invitations must be checked on the server for every read and write. Admin-only room creation and badge management must use `getAdmin` or an equivalent server-side role check; never trust client role state.
- Private rooms require an owner invitation and a password verified against a bcrypt hash. Never return room password hashes. Owner room deletion is a soft delete; do not immediately remove room-message documents because their three-day TTL is the cleanup path.
- Room icons must use the small fixed Lucide icon set. Room banners may contain text and HTTPS image URLs; validate updates on the server.
- Do not show empty chat lists or birthday empty states while the initial people/room requests are pending. Show a compact loading state first.
- Keep direct messages in MongoDB for seven days and room messages for three days. WebSocket messages are transport events; MongoDB remains the source of truth across Vercel function instances.
- Birthdays are opt-in and belong on the shared Lounge wall, not direct-message headers. Only expose month and day to other members; never send the birth year in public APIs.
- Image and audio attachments are one-time live media. Never persist their payloads in MongoDB, object storage, logs, analytics, or browser storage. Cap files at 1 MB; images stay in volatile page memory until reload and keep the existing audio upload/playback behavior. Explain that Vercel delivery is limited to sockets on the same function instance.
- Direct messages expire after seven days; room messages expire after three days. Keep model TTL indexes and history query cutoffs aligned with those periods.
- YouTube discovery must not scrape YouTube. Use a YouTube search link, accept pasted video URLs, and use the standard embedded player; do not add an API key requirement.
- The message composer uses its rounded parent focus ring; suppress the global square focus outline on its textarea only, while preserving keyboard-visible focus on the composer.
- Read the installed Next.js guides under `node_modules/next/dist/docs/` before changing route handlers or framework configuration.
