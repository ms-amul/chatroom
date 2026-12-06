# Goszip

Goszip is a live chat and community app built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, MongoDB, and Vercel WebSockets.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set `MONGODB_URI`, a long random `JWT_SECRET`, and a separate `ADMIN_SETUP_KEY`. Set `ENABLE_ADMIN_BOOTSTRAP=true` only while creating the first admin; the setup option stays hidden by default and disappears once an admin exists. Add `IPINFO_TOKEN` to enable enriched IP geolocation in the admin profile details.
3. Install and start:

```bash
npm install
npm run dev
```

Run `npm run dev` and open the Vercel CLI URL. Temporarily set `ENABLE_ADMIN_BOOTSTRAP=true`, use **Set up first administrator**, and enter the `ADMIN_SETUP_KEY`. Set the flag back to `false` after setup. Public signups always create regular users. Local development uses Goszip's native Vercel WebSocket route through Vercel CLI; there is no custom server or Redis requirement.

## Behavior

- Messages are stored in MongoDB and automatically expire after seven days.
- Unread message counts persist and are cleared when a conversation is opened.
- The people list includes all registered users, with online users shown first and unread counts beside senders.
- Messages can be sent while the recipient is offline; they are stored in MongoDB and appear when the recipient returns.
- Presence and message delivery are shared through MongoDB polling, so serverless instances do not require an in-memory Socket.IO server.
- Presence leases are renewed through an authenticated HTTP heartbeat as well as the WebSocket, so member online indicators continue updating if a socket reconnects or is temporarily unavailable. The top connection label still reports the WebSocket transport itself.
- Usernames preserve the casing entered at signup/profile edit. Account lookup and duplicate checks ignore case.
- Members can choose Light, Dark, or System theme from the sidebar footer.
- The admin overview includes a seven-day chart for new members and messages plus a country distribution based on recent IP geolocation. Message history expires after seven days, so the chart uses that same reporting window.
- Members can set a profile image, optionally share their birthday, and receive compact badges from an administrator.
- Administrators can view recent IP-derived location details. IP geolocation is approximate and can be inaccurate for VPNs or mobile networks.
- Every member automatically joins the shared Lounge. Public rooms can be joined by any member; private rooms are invite-only and created by administrators.
- Private rooms require an administrator invitation and a password. Passwords are stored as bcrypt hashes. Administrators can select room icons, set/update text and image banners, and soft-delete rooms; message documents retain their normal seven-day TTL.
- Room messages are retained in MongoDB for seven days and delivered across function instances by the realtime route.
- The sidebar slides over the chat, and the active chat can be minimized to return to the Lounge. Member badges use small animated inline rank marks.
- Each member has one rank badge at a time. Administrators can set it from the admin page or a member profile opened from chat.
- Birthdays appear on the Lounge wall and in its birthday list, not on direct-message headers.
- Image and audio attachments are one-time live media, capped at 1 MB. Their payload is held in memory only, removed after viewing/playback or after two minutes, and never saved to MongoDB or object storage. Vercel can only relay this ephemeral media between sockets on the same function instance; a recipient on another instance will get a delivery-unavailable notice.

See [Product and design notes](docs/PRODUCT_AND_DESIGN.md) for the room model, moderation boundaries, and deployment architecture, and [the design system](docs/DESIGN_SYSTEM.md) before changing the interface.

## Production

### Vercel

Vercel uses the native WebSocket route. Enable Fluid Compute and set `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_SETUP_KEY` in Vercel for Production and Preview, then redeploy. Set `ENABLE_ADMIN_BOOTSTRAP=true` only during initial admin setup, then disable it. Add `IPINFO_TOKEN` if you want enriched location details in the admin profile modal; it is private and used only by the server. MongoDB stores presence and message history; the route polls MongoDB every two seconds for cross-instance messages/presence and the client renews an authenticated presence lease over HTTP, so no Redis provider is required. Connections reconnect automatically at the function duration limit.

