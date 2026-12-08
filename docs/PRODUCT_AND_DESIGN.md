# Goszip product and design notes

## Product structure

- **Home:** the public root page introduces Goszip and links into chat. Authentication is shown only after a visitor chooses to enter.
- **Chat navigation:** selected tab and active conversation or room are reflected in URL query parameters. Loaded message histories stay in page memory for quick switching.

- **Lounge:** the default shared room. A member is enrolled when the authenticated client loads the room list.
- **Public rooms:** listed for every authenticated member. A member must join before reading or posting. Admins can enable a notification switch per custom or Staff room (not needed for the default Lounge) so members outside that room receive alert chimes and see one compact grouped card per room inside `NotificationBell` (with sender avatars and latest message preview).
- **Private rooms:** password-gated rooms created by administrators (passwords stored as bcrypt hashes). The Staff Room is visible to everyone in the roster while membership/access stays admin-configured with user search. Administrators can soft-delete custom rooms.
- **Direct chats:** persistent one-to-one messages that can be sent while the recipient is offline. Opening a direct chat overlays `DirectChatOverlay` above the current room and can be minimized (up to two simultaneously) to the bottom dock beside the mobile menu trigger.
- **People & Sidebar tabs:** sidebar tabs appear in order: **Chats**, **Rooms**, **All users** (defaulting to Chats while the Lounge workspace stays active behind it). Searchable rank-sorted member list with presence badges and unread counts. Both participants can permanently clear a conversation from the Chats list with confirmation.
- **Birthdays, Age & Gender:** opt-in month/day visibility on the Lounge wall (`BirthdaysModal`); viewing a member's profile renders iOS water-drop glass **Gender** and server-computed **Age** tiles before **Birthday** (without exposing the birth year) and **Member since**. Optional gender (`male`, `female`, `trans` / `other` / unset) drives subtle outline glow rings around `UserAvatar` (blue / pink / yellow, stepping down to a `0.75px` hairline ring on tiny room avatars). Both room and DM workspaces render floating split iOS glass headers and a floating frosted composer footer with warm-amber contour glow so messages blur smoothly behind them on scroll.

## Client architecture & component breakdown

- **Entry & SEO (`src/app/`, `src/lib/site.ts`):** `page.tsx` is a Server Component rendering SEO metadata, JSON-LD structured data, and `GoszipEntry`. `layout.tsx` configures `metadataBase`, title templates, canonical `/`, `robots`, and `openGraph`/`twitter` defaults, backed by `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `twitter-image.tsx`, and `admin/layout.tsx` (`noindex` on `/admin`).
- **Route lazy loading (`GoszipEntry.tsx`, `AuthPanel.tsx`):** `GoszipEntry` uses `next/dynamic` (with CTA hover/focus preloading) so visitors on `HomePage` do not download `AuthPanel` or `ChatRoom` until entering. `AuthPanel` dynamically imports `ProfileImagePicker` only on signup.
- **Chat orchestrator (`ChatRoom.tsx`):** Manages session bootstrap, WebSocket realtime connection, REST history cache, room/DM state, and coordinates modular subcomponents under `src/app/components/chat/`:
  - Always-ready workspace modules: `types.tsx`, `useBackgroundKeepalive.ts`, `ChatSidebar.tsx`, `RoomWorkspace.tsx`, `DirectChatOverlay.tsx`, `MessageThread.tsx`, `ChatComposer.tsx`, `NotificationBell.tsx`.
  - On-demand `next/dynamic` modules: `ScreenEffectOverlay.tsx`, `ProfileModal.tsx`, `RoomCreateModal.tsx`, `RoomPasswordModal.tsx`, `RoomSettingsModal.tsx`, `BirthdaysModal.tsx`, `ImageLightbox.tsx`, `YouTubeSearchModal.tsx`, `YouTubePreviewModal.tsx`, `FloatingYouTubePlayer.tsx`, `ConfirmDialogs.tsx`.

## Admin controls

Administrators can manage member roles and one active badge in `/admin`. The chat profile menu also exposes badge grant and removal controls, plus admin-only IP-derived account details. Room creation is available from the Rooms sidebar, with a fixed icon set, private-room invite/password controls, and optional banner text/image. Admins can edit banners/icons from room settings and soft-delete rooms from the sidebar.

## Visual system

- Dark charcoal canvas with layered neutral surfaces.
- Warm amber is the primary action and focus accent; rank colors distinguish badges without dominating the member name.
- Avatars remain square-source, circularly cropped, and consistent in size.
- Each member has one active rank badge. Admin is derived from the account role (`admin` / Owner), and `queen` badge holders also receive full site-wide Admin privileges (`hasAdminAccess`). Name badges are compact inline marks; Queen uses a heart only, King a crown, Commander a shield, Verified a check, and VIP a gem. Every mark has a distinct restrained animation.
- Use short, subtle motion for badge identity and modal transitions. Honor `prefers-reduced-motion`.
- On desktop, the sidebar stays visible beside the active chat. On small screens, it overlays the chat as a drawer. Sign-out uses a confirmation dialog.
- Hold the main chat shell until initial people and room requests settle; show a compact loading state rather than a false empty list.
- The message field uses the rounded composer container for focus feedback. Do not apply the global square focus outline to its textarea.
- Birthdays appear in the shared Lounge wall and its birthday dialog (filtered to the upcoming 7 days), never in a direct-message header.
- Image sharing opens a pre-send preview panel (`ImageSendModal`) with a **View once (10s)** option (rendered as a bubbly jittery tile, opened in a 10-second protected `<canvas>` viewer `ViewOnceLightbox`, and immediately purged from storage/DB on close via `/api/chat/media/[id]/consume`), while normal images use `ImageLightbox`; voice sharing turns `ChatComposer` into an animated inline `MediaRecorder` bar with Cancel (`X`) directly before Send, storing audio/images up to 1 MB with 3-hour room TTL and 3-day DM TTL. Special Effects (`Sparkles`) are DM-only 5-minute TTL messages that auto-play once on first view per member and disappear after 5 minutes. Keep attachment actions secondary to text chat.
- Members can configure availability (`Free`, `Offline`, `DND`) in `ProfileModal`; `DND` blocks unsolicited DM initiations (server + client) until the DND member sends the first message. `@username` mentions in rooms and DMs surface in `NotificationBell` (embedded in top-right header pills with a jelly-wobble animation), and minimized direct chats (FIFO max 2) persist in URL query parameters (`min`).
- Lightweight in-thread games (`GamePickerModal`, `GameCard`, `/api/chat/games/[messageId]/move`) run from the `+` composer menu (DM: Tic-Tac-Toe, Rock Paper Scissors, Roll a Die, Coin Flip; Room: Word Scramble, Quick Trivia, Roll a Die, Quick Group Poll). Admins can also create **Scribble** rooms (`roomType: 'scribble'`, `ScribbleWorkspace`, `/api/chat/rooms/[roomId]/scribble`) with optional room passwords, admin-controlled start/stop, batched canvas drawing, word guessing, and a top-right live Scorecard button.

## Data and realtime

- MongoDB stores members, direct messages, rooms, room membership, room messages, presence leases, and temporary uploaded media (`ChatroomMediaAsset`).
- Direct messages expire after three days (DM special-effect messages expire after 5 minutes) and room messages after one day (with room media assets capped strictly at 3 hours). MongoDB TTL indexes enforce retention, with history queries and signed media endpoints enforcing cutoffs while TTL cleanup runs.
- Live typing indicators (`chat:typing`, `room:typing`) relay solely over WebSockets in memory with zero database persistence or polling loops.
- Before uploading, `src/lib/clientMediaCompression.ts` compresses static images (downscaled to `<= 1280px` and re-encoded as WebP/JPEG targeting ~50–60% size savings while keeping GIF animations intact) and compresses voice recordings (`14 kbps` mono `MediaRecorder` speech capture with silence-trimmed 16 kHz mono WAV reduction for oversized uncompressed clips) before checking the 1 MB cap.
- Uploaded images/GIFs and recorded voice notes (up to 1 MB) upload via `POST /api/chat/media` to UploadThing (`src/lib/uploadthingStorage.ts` via `UPLOADTHING_TOKEN` using `ufsUrl`, with optional Cloudflare R2 or MongoDB buffer fallback), storing only `ChatroomMediaAsset` TTL metadata in MongoDB and streaming via HMAC-signed `/api/chat/media/[id]` with byte-range (`206`) support for iOS Safari `<audio>` compatibility. Before each upload, `pruneExpiredAndEnforceCap` automatically removes expired files and evicts oldest assets once approaching the rolling quota (`1.8 GB` default on UploadThing's `2 GB` free tier) so overages never block or incur charges. Message, conversation, wall, and `/admin` storage purges (`DELETE /api/admin/storage`) remove both remote files and MongoDB records immediately.
- YouTube links are ordinary chat text and follow the containing chat's expiry. Users search in YouTube, paste a URL for an embedded preview, and can open it in the floating player. No YouTube Data API key is needed.
- The Vercel WebSocket route polls MongoDB for presence and messages so connected clients on different function instances receive updates. REST history and signed media endpoints remain authenticated/verified across all function instances.
- Presence uses throttled `40s` lease writes (`65s` lease TTL) with a shared in-memory snapshot cache (`src/lib/presenceCache.ts`) and a **1-minute grace period** (`60s` after disconnect/backgrounding) before marking members offline or updating room online counts, while explicit sign-out clears presence immediately. The connection indicator continues to describe WebSocket transport health.
- Admin activity reporting shows seven-day member signups and direct/room message totals, plus a country distribution from stored latest-IP location. It does not claim historical online-user counts because the app does not retain daily presence snapshots.
- Usernames preserve their display casing. Authentication and duplicate checks compare case-insensitively.
- `ENABLE_ADMIN_BOOTSTRAP` controls whether the first-admin option is exposed. Default it to `false`; enable temporarily alongside `ADMIN_SETUP_KEY` for initial setup, then disable it. Server-side bootstrap remains gated by both the flag and the setup key.
- `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_SETUP_KEY` are required for deployment. `ENABLE_ADMIN_BOOTSTRAP` defaults to false. `IPINFO_TOKEN` is optional and private. `UPLOADTHING_TOKEN` enables UploadThing 2 GB free storage (with optional `MEDIA_STORAGE_CAP_MB` override).
- Room deletion marks the room unavailable and leaves its messages for the existing one-day TTL cleanup.
- Private password-protected rooms grant a 24-hour entry pass (`passwordPasses` checked against `passwordUpdatedAt` via `hasValidRoomPass` in `src/lib/chatRooms.ts`) so members can re-enter directly until 24 hours elapse or the room password is changed.
- Hot queries across `User`, `ChatRoom`, `ChatMessage`, `ChatRoomMessage`, and `MediaAsset` use targeted compound/sparse indexes, and `ensureLoungeMembership` / `ensureStaffRoomMembership` skip redundant writes when membership is already present.

## Operational notes

- Run locally with `npm run dev` through Vercel CLI; enable Fluid Compute for Vercel deployment.
- Build with `npm run build` before deployment.
- Do not introduce Redis or a custom Socket.IO server without revisiting the deployment architecture and this document.
