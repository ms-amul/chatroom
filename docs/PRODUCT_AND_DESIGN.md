# Chatroom product and design notes

## Product structure

- **Lounge:** the default shared room. A member is enrolled when the authenticated client loads the room list.
- **Public rooms:** listed for every authenticated member. A member must join before reading or posting.
- **Private rooms:** visible only to their invited members and administrators. Administrators create rooms and choose invitees.
- **Direct chats:** persistent one-to-one messages that can be sent while the recipient is offline.
- **People:** searchable member list with presence and unread counts.
- **Birthdays:** opt-in month/day visibility. A birthday entry opens a direct chat with that member.

## Admin controls

Administrators can manage member roles and badges in `/admin`. The chat profile menu also exposes badge grant and removal controls, plus admin-only IP-derived account details. Room creation is available from the Rooms sidebar.

## Visual system

- Dark charcoal canvas with layered neutral surfaces.
- Warm amber is the primary action and focus accent; rank colors distinguish badges without dominating the member name.
- Avatars remain square-source, circularly cropped, and consistent in size.
- Name badges are compact inline marks; Queen uses a crown/heart treatment, King a crown, Commander a shield, Verified a check, and VIP a gem.
- Use short, subtle motion for badge identity and modal transitions. Honor `prefers-reduced-motion`.
- On small screens, the sidebar overlays the chat. The open conversation can be minimized to return to the main Lounge view.

## Data and realtime

- MongoDB stores members, direct messages, rooms, room membership, room messages, and presence leases.
- Both direct and room messages expire after seven days using MongoDB TTL indexes.
- The Vercel WebSocket route polls MongoDB for presence and messages so connected clients on different function instances receive updates. REST history endpoints remain authenticated and enforce room membership.
- `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_SETUP_KEY` are required for deployment. `IPINFO_TOKEN` is optional and private.

## Operational notes

- Run locally with `npm run dev` through Vercel CLI; enable Fluid Compute for Vercel deployment.
- Build with `npm run build` before deployment.
- Do not introduce Redis or a custom Socket.IO server without revisiting the deployment architecture and this document.
