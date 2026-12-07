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

- Keep UI modular and lazily loaded: place chat subcomponents and custom hooks under `src/app/components/chat/`. Reuse `ChatSidebar`, `RoomWorkspace`, `DirectChatOverlay`, `MessageThread`, `ChatComposer`, `NotificationBell`, `UserAvatar`, `MemberBadges`, and `ConfirmDialogs` instead of duplicating markup in `ChatRoom.tsx`. Load modals, image/audio/YouTube pickers, and overlays via `next/dynamic`.
- Keep the chat interface quiet, compact, and responsive. Use the existing charcoal surfaces, warm amber accents, restrained borders, and short transitions; avoid oversized avatars, badges, shadows, or decorative gradients. Use subtle static CSS rings on `UserAvatar` for gender (`male` blue, `female` pink, `trans`/`other`/unset neutral white).
- A member has at most one active badge (admins receive the full Admin mark from their role). Render rank marks inline before names; icons and text must remain smaller than the username. Queen uses a heart only; do not pair it with a crown. Give every rank a restrained identity animation, honor reduced motion, and keep the badge title accessible.
- Show the sidebar as a persistent column on desktop. On mobile, use a slide-over drawer with a scrim and a visible close control above the footer. Opening a personal direct chat layers `DirectChatOverlay` above the current room; personal chats minimize (max 2) into the bottom dock beside the mobile hamburger (with minimized YouTube playback in slot 1).
- The root URL is the public Goszip landing page with dynamic lazy loading of auth/chat in `GoszipEntry`. Let members choose to enter chat or sign in; do not open authentication automatically on first visit. Confirm sign-out in an accessible dialog (`LogoutConfirmModal`). Preserve canonical SEO metadata (`src/lib/site.ts`, `layout.tsx`, `page.tsx`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`) and keep `/admin` marked `noindex`.
- Keep the selected sidebar tab and active chat or room in URL query parameters. Cache loaded histories in memory so switching between already-opened conversations does not repeat history requests.
- All members join the shared Lounge automatically. Public room access and private room invitations must be checked on the server for every read and write. Admin-only room creation and badge management must use `getAdmin` or an equivalent server-side role check; never trust client role state.
- Private rooms require an owner invitation and a password verified against a bcrypt hash. Never return room password hashes. Owner room deletion is a soft delete; do not immediately remove room-message documents because their three-day TTL is the cleanup path.
- Room icons must use the small fixed Lucide icon set. Room banners may contain text and HTTPS image URLs; validate updates on the server. Non-Lounge rooms support an admin-configurable `notificationsEnabled` switch (`RoomCreateModal` / `RoomSettingsModal`) that plays notification alerts and aggregates unread room activity into a single grouped card per room in `NotificationBell` (with unique sender avatars and latest message preview).
- Do not show empty chat lists or birthday empty states while the initial people/room requests are pending. Show a compact loading state first.
- Keep direct messages in MongoDB for seven days and room messages for three days (`ChatMessage` / `ChatRoomMessage` TTL indexes and history cutoffs). Special-effect DM messages expire after 5 minutes, and room media assets expire after 3 hours (`MediaAsset` TTL index + signed streaming endpoint `/api/chat/media/[id]`). WebSocket messages are transport events; MongoDB remains the source of truth across Vercel function instances.
- Birthdays are opt-in and belong on the shared Lounge wall, not direct-message headers. Only expose month and day to other members; never send the birth year in public APIs.
- Image/GIF attachments and inline-recorded voice messages (`MediaRecorder`) undergo client-side compression (`src/lib/clientMediaCompression.ts`: Canvas WebP/JPEG downscaling targeting ~50–60% smaller images, plus `14 kbps` mono speech recording + silence-trimmed 16 kHz WAV fallback) before enforcing the 1 MB upload cap, and are stored in UploadThing (`src/lib/uploadthingStorage.ts` via `UPLOADTHING_TOKEN` and `ufsUrl`, falling back to R2 or MongoDB buffers when unconfigured) with `MediaAsset` TTL metadata and automatic expired + oldest-first rolling eviction (`pruneExpiredAndEnforceCap`) so usage stays safely under the free quota without charges. Media streams via HMAC-signed byte-range `GET /api/chat/media/[id]`. Room media expires strictly at 3 hours; DM media follows the 7-day DM TTL, deletes purge remote objects + DB records, and `/admin` shows a storage usage progress bar with full storage purge (`/api/admin/storage`). Audio file picking is removed in favor of the inline composer recorder bar with a Cancel button directly before Send, and sent media messages support reply and delete like text messages.
- Direct messages expire after seven days (with DM special-effect messages expiring after 5 minutes); room messages expire after three days (with room media assets capped at 3 hours). Keep model TTL indexes and history query cutoffs aligned with those periods.
- YouTube discovery must not scrape YouTube. Use a YouTube search link, accept pasted video URLs, and use the standard embedded player; do not add an API key requirement.
- The message composer uses its rounded parent focus ring; suppress the global square focus outline on its textarea only, while preserving keyboard-visible focus on the composer. Keep mobile input/textarea text at `16px` (`text-base sm:text-sm`) with `--chat-vh` / `--chat-top` `visualViewport` tracking and reactive height sizing so iOS Safari never auto-zooms or obscures typed lines. Keep `overscroll-behavior-x: none` and the `popstate` history lock active in chat so Android back swipes stay inside the site, and return `/admin` back navigation directly to the chat URL.
- Relay typing states (`chat:typing` / `room:typing`) over WebSocket memory only (zero DB writes). Keep Special Effects (`Sparkles`) exclusive to personal direct chats as persistent 5-minute TTL `ChatMessage.effect` items that auto-play once on first view per member (tracked in `localStorage`) with GPU-only CSS animations honored by `prefers-reduced-motion`.
- Read the installed Next.js guides under `node_modules/next/dist/docs/` before changing route handlers or framework configuration.
