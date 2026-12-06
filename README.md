# Chatroom

Standalone live chat app built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, MongoDB, and Vercel WebSockets.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set `MONGODB_URI`, a long random `JWT_SECRET`, and a separate `ADMIN_SETUP_KEY`. Add `IPINFO_TOKEN` to enable enriched IP geolocation in the admin profile details.
3. Install and start:

```bash
npm install
npm run dev
```

Run `npm run dev` and open the Vercel CLI URL. Use **Set up first administrator** on the sign-in screen and enter the `ADMIN_SETUP_KEY`. Public signups always create regular users. Local development uses Vercel's native WebSocket route through Vercel CLI; there is no custom server or Redis requirement.

## Behavior

- Messages are stored in MongoDB and automatically expire after seven days.
- Unread message counts persist and are cleared when a conversation is opened.
- The people list includes all registered users, with online users shown first and unread counts beside senders.
- Messages can be sent while the recipient is offline; they are stored in MongoDB and appear when the recipient returns.
- Presence and message delivery are shared through MongoDB polling, so serverless instances do not require an in-memory Socket.IO server.
- Members can set a profile image, optionally share their birthday, and receive compact badges from an administrator.
- Administrators can view recent IP-derived location details. IP geolocation is approximate and can be inaccurate for VPNs or mobile networks.
- Every member automatically joins the shared Lounge. Public rooms can be joined by any member; private rooms are invite-only and created by administrators.
- Room messages are retained in MongoDB for seven days and delivered across function instances by the realtime route.
- The sidebar slides over the chat, and the active chat can be minimized to return to the Lounge. Member badges use small animated inline rank marks.
- Administrators can grant or revoke badges from the admin page or a member profile opened from chat. The top bar includes the shared-birthday list with a shortcut to direct message each member.

See [Product and design notes](docs/PRODUCT_AND_DESIGN.md) for the room model, moderation boundaries, visual rules, and deployment architecture.

## Production

### Vercel

Vercel uses the native WebSocket route. Enable Fluid Compute and set `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_SETUP_KEY` in Vercel for Production and Preview, then redeploy. Add `IPINFO_TOKEN` if you want enriched location details in the admin profile modal; it is private and used only by the server. MongoDB stores presence and message history; the route polls MongoDB every two seconds for cross-instance presence and message updates, so no Redis provider is required. Connections reconnect automatically at the function duration limit.

