# Goszip

Goszip is a live chat and community app built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, MongoDB, and Vercel WebSockets.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set `MONGODB_URI`, a long random `JWT_SECRET`, a separate `ADMIN_SETUP_KEY`, and a strong `CRON_SECRET` for scheduled guest cleanup. Set `ENABLE_ADMIN_BOOTSTRAP=true` only while creating the first admin; the setup option stays hidden by default and disappears once an admin exists. Add `IPINFO_TOKEN` to enable enriched IP geolocation in the admin profile details.
3. Install and start:

```bash
npm install
npm run dev
```

Run `npm run dev` and open the Vercel CLI URL. Temporarily set `ENABLE_ADMIN_BOOTSTRAP=true`, use **Set up first administrator**, and enter the `ADMIN_SETUP_KEY`. Set the flag back to `false` after setup. Public signups always create regular users. Local development uses Goszip's native Vercel WebSocket route through Vercel CLI; there is no custom server or Redis requirement.

## Behavior

- Direct messages are stored in MongoDB for seven days; room messages expire after three days.
- Unread message counts persist and are cleared when a conversation is opened.
- The people list includes all registered users, with online users shown first and unread counts beside senders.
- Messages can be sent while the recipient is offline; they are stored in MongoDB and appear when the recipient returns.
- Presence and message delivery are shared through MongoDB polling, so serverless instances do not require an in-memory Socket.IO server.
- Presence leases are renewed through an authenticated HTTP heartbeat as well as the WebSocket, so member online indicators continue updating if a socket reconnects or is temporarily unavailable. The top connection label still reports the WebSocket transport itself.
- Usernames preserve the casing entered at signup/profile edit. Account lookup and duplicate checks ignore case.
- Members can choose Light, Dark, or System theme from the sidebar footer.
- The owner overview includes a seven-day chart for new members and messages plus a country distribution based on recent IP geolocation. Room-message totals can only cover the three days retained for rooms.
- Members can set a profile image, optionally share their birthday, and receive compact badges from an administrator.
- Sign-in offers temporary guest profiles with a username, avatar, and gender but no password. A protected five-minute Vercel Cron job removes inactive guests and cascades deletion to their chat data after six hours; configure `CRON_SECRET` for this full cleanup. MongoDB also has a 24-hour TTL fallback for the guest account record itself if the scheduled job is unavailable. The TTL fallback does not run the chat-data cascade; message and media TTLs remain responsible for their normal expiry. Administrators can identify guests and review their recorded IP/location and network details, like other profiles.
- Administrators can view recent IP-derived location details for all profiles, including guests. IP geolocation is approximate and can be inaccurate for VPNs or mobile networks.
- Administrators can create managed live profiles with normal user profile fields (including an admin-set birthday that determines the displayed age), always-on/6-hour/12-hour/daily timezone schedules, and limited greeting auto-replies. The pure, replaceable reply engine matches greetings before any bot-config lookup; matched replies are persisted after the original message is acknowledged, so ordinary messages skip reply work and do not wait on it. Duration schedules can be restarted without changing profile details. Unrecognized or identity questions receive no automatic response; administrators can review the latest direct messages in the Live Bots panel and use **Go** to open the full chat in a time-limited managed session.
- Adult-topic auto-replies are available only from female Live Bots when a member has explicitly opted in and their saved birth date indicates they are at least 18. They trigger only after the member starts an adult topic; the preference is private and can be turned off in their own profile.
- Deleting a user or managed live profile removes their direct-message conversations, authored room messages, stored media, presence, bot settings, and room membership/invitation grants.
- Every member automatically joins the shared Lounge. Public rooms can be joined by any member; private rooms are invite-only and created by administrators.
- Private rooms require an owner invitation and a password. Passwords are stored as bcrypt hashes. Owners can select room icons, set/update text and image banners, and soft-delete rooms; room messages retain their three-day TTL.
- Room messages are retained in MongoDB for three days and delivered across function instances by the realtime route.
- The sidebar slides over the chat, and the active chat can be minimized to return to the Lounge. Member badges use small animated inline rank marks.
- Each member has one rank badge at a time. Administrators can set it from the admin page or a member profile opened from chat.
- Birthdays appear on the Lounge wall and in its birthday list, not on direct-message headers.
- Images and audio are one-time live media, capped at 1 MB. Their payload is held in browser/function memory only and never saved to MongoDB or object storage. Images remain in the current page until reload; audio keeps its current upload/playback behavior. Vercel can only relay this ephemeral media between sockets on the same function instance.
- YouTube search opens YouTube in a new tab; users paste a video link to preview, play in the floating player, or share into the current chat. This uses the standard YouTube embed and requires no YouTube API key.

See [Product and design notes](docs/PRODUCT_AND_DESIGN.md) for the room model, moderation boundaries, and deployment architecture, and [the design system](docs/DESIGN_SYSTEM.md) before changing the interface.

## Production

### Vercel

Vercel uses the native WebSocket route. Enable Fluid Compute and set `MONGODB_URI`, `JWT_SECRET`, `ADMIN_SETUP_KEY`, and `CRON_SECRET` in Vercel for Production and Preview, then redeploy. Use a long random value for `CRON_SECRET`; Vercel sends it as a bearer token to the five-minute guest-cleanup cron. Set `ENABLE_ADMIN_BOOTSTRAP=true` only during initial admin setup, then disable it. Add `IPINFO_TOKEN` if you want enriched location details in the admin profile modal; it is private and used only by the server. MongoDB stores presence and message history; the route polls MongoDB every two seconds for cross-instance messages/presence and the client renews an authenticated presence lease over HTTP, so no Redis provider is required. Connections reconnect automatically at the function duration limit.
