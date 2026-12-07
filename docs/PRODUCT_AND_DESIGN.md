# Goszip product and design notes

## Product structure

- **Home:** the public root page introduces Goszip and links into chat. Authentication is shown only after a visitor chooses to enter.
- **Chat navigation:** selected tab and active conversation or room are reflected in URL query parameters. Loaded message histories stay in page memory for quick switching.

- **Lounge:** the default shared room. A member is enrolled when the authenticated client loads the room list.
- **Public rooms:** listed for every authenticated member. A member must join before reading or posting.
- **Private rooms:** visible only to invited members and administrators. Joining requires the room password; store only a bcrypt hash. Administrators choose invitees and can soft-delete rooms.
- **Direct chats:** persistent one-to-one messages that can be sent while the recipient is offline.
- **People:** searchable member list with presence and unread counts.
- **Birthdays:** opt-in month/day visibility. A birthday entry opens a direct chat with that member.

## Admin controls

Administrators can manage member roles and one active badge in `/admin`. The chat profile menu also exposes badge grant and removal controls, plus admin-only IP-derived account details. Room creation is available from the Rooms sidebar, with a fixed icon set, private-room invite/password controls, and optional banner text/image. Admins can edit banners/icons from room settings and soft-delete rooms from the sidebar.

## Visual system

- Dark charcoal canvas with layered neutral surfaces.
- Warm amber is the primary action and focus accent; rank colors distinguish badges without dominating the member name.
- Avatars remain square-source, circularly cropped, and consistent in size.
- Each member has one active rank badge. Admin is derived from the account role. Name badges are compact inline marks; Queen uses a heart only, King a crown, Commander a shield, Verified a check, and VIP a gem. Every mark has a distinct restrained animation.
- Use short, subtle motion for badge identity and modal transitions. Honor `prefers-reduced-motion`.
- On desktop, the sidebar stays visible beside the active chat. On small screens, it overlays the chat as a drawer. Sign-out uses a confirmation dialog.
- Hold the main chat shell until initial people and room requests settle; show a compact loading state rather than a false empty list.
- The message field uses the rounded composer container for focus feedback. Do not apply the global square focus outline to its textarea.
- Birthdays appear in the shared Lounge wall and its birthday dialog, never in a direct-message header.
- Image sharing uses a compact square one-time icon; audio sharing uses an inline player revealed on click. Keep attachment actions secondary to text chat.

## Data and realtime

- MongoDB stores members, direct messages, rooms, room membership, room messages, and presence leases.
- Direct messages expire after seven days and room messages after three days. MongoDB TTL indexes enforce retention, with history queries also enforcing the room cutoff while TTL cleanup runs.
- Live image and audio payloads do not enter MongoDB or object storage. The client sends at most 1 MB through the WebSocket and keeps it in volatile browser memory. Images stay visible until page reload; the existing audio upload/playback behavior remains.
- YouTube links are ordinary chat text and follow the containing chat's expiry. Users search in YouTube, paste a URL for an embedded preview, and can open it in the floating player. No YouTube Data API key is needed.
- Vercel pins a WebSocket to one Function instance, but does not guarantee that another member's socket uses that same instance. Without a broker or storage, live media is best-effort to same-instance recipients only. Never describe it as globally reliable; the sender receives an explicit delivery failure when no same-instance recipient is available.
- The Vercel WebSocket route polls MongoDB for presence and messages so connected clients on different function instances receive updates. REST history endpoints remain authenticated and enforce room membership.
- Authenticated HTTP presence heartbeats also renew MongoDB leases every 12 seconds; each lease expires after 45 seconds. This keeps the member roster accurate during socket reconnects. The connection indicator continues to describe WebSocket transport health.
- Admin activity reporting shows seven-day member signups and direct/room message totals, plus a country distribution from stored latest-IP location. It does not claim historical online-user counts because the app does not retain daily presence snapshots.
- Usernames preserve their display casing. Authentication and duplicate checks compare case-insensitively.
- `ENABLE_ADMIN_BOOTSTRAP` controls whether the first-admin option is exposed. Default it to `false`; enable temporarily alongside `ADMIN_SETUP_KEY` for initial setup, then disable it. Server-side bootstrap remains gated by both the flag and the setup key.
- `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_SETUP_KEY` are required for deployment. `ENABLE_ADMIN_BOOTSTRAP` defaults to false. `IPINFO_TOKEN` is optional and private.
- Room deletion marks the room unavailable and leaves its messages for the existing three-day TTL cleanup.

## Operational notes

- Run locally with `npm run dev` through Vercel CLI; enable Fluid Compute for Vercel deployment.
- Build with `npm run build` before deployment.
- Do not introduce Redis or a custom Socket.IO server without revisiting the deployment architecture and this document.
