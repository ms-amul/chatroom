<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Chatroom product and design rules

- Keep the chat interface quiet, compact, and responsive. Use the existing charcoal surfaces, warm amber accents, restrained borders, and short transitions; avoid oversized avatars, badges, shadows, or decorative gradients.
- Render member rank marks inline with names. Icons and text must remain smaller than the username; support reduced motion and keep the badge title accessible.
- The sidebar is a dismissible overlay. Keep the active room or conversation visible underneath, and provide an explicit minimize action that returns to the main view.
- All members join the shared Lounge automatically. Public room access and private room invitations must be checked on the server for every read and write. Admin-only room creation and badge management must use `getAdmin` or an equivalent server-side role check; never trust client role state.
- Keep direct messages and room messages in MongoDB with the seven-day TTL. WebSocket messages are transport events; MongoDB remains the source of truth across Vercel function instances.
- Birthdays are opt-in. Only expose month and day to other members; never send the birth year in the public people or birthday APIs.
- Read the installed Next.js guides under `node_modules/next/dist/docs/` before changing route handlers or framework configuration.
