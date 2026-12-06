# Chatroom

Standalone live chat app built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, MongoDB, and Socket.IO.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set `MONGODB_URI`, a long random `JWT_SECRET`, and a separate `ADMIN_SETUP_KEY`.
3. Install and start:

```bash
npm install
npm run dev
```

Open `http://localhost:3001`. Use **Set up first administrator** on the sign-in screen and enter the `ADMIN_SETUP_KEY`. Public signups always create regular users.

`npm run dev` uses the bundled Socket.IO server for local development. For local testing of Vercel's native WebSocket route, set `NEXT_PUBLIC_CHAT_TRANSPORT=vercel`, then run `npm run dev:vercel` with Vercel CLI 54.14.2 or newer. The Vercel route uses MongoDB for presence and message polling; it does not need Redis.

## Behavior

- Messages are stored in MongoDB and automatically expire after seven days.
- Unread message counts persist and are cleared when a conversation is opened.
- The people list includes all registered users, with online users shown first and unread counts beside senders.
- Messages can be sent while the recipient is offline; they are stored in MongoDB and appear when the recipient returns.
- Presence is held in server memory. Run one persistent Node.js instance; serverless deployments and multiple instances without a Socket.IO adapter do not support shared presence.
- Deleting an account removes its messages and clears its favorite references.

## Production

### Vercel

Vercel uses the native WebSocket route. Enable Fluid Compute and set `MONGODB_URI`, `JWT_SECRET`, and `NEXT_PUBLIC_CHAT_TRANSPORT=vercel` in Vercel for Production and Preview, then redeploy. MongoDB stores presence and message history; the route polls MongoDB every two seconds for cross-instance presence and message updates, so no Redis provider is required. Connections are closed at the function duration limit and reconnect automatically. This polling creates additional MongoDB reads.

### Persistent Node host

Use a persistent Node.js host with one instance:

```bash
npm run build
npm start
```

Configure `MONGODB_URI`, `JWT_SECRET`, `ADMIN_SETUP_KEY`, and `PORT` in the host environment. This uses the bundled Socket.IO server instead of the Vercel route.

