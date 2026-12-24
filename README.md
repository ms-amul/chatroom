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
- Sign-in offers temporary guest profiles with a username, avatar, and gender but no password. Guests inactive for six hours are rejected by authentication. The admin **Guests** tab lists inactive guests and provides a manual cleanup action that removes matching accounts and cascades deletion to their chat data. MongoDB also has a 24-hour TTL fallback for the guest account record; TTL deletion does not cascade to related data, which remains subject to its normal message and media retention. Administrators can identify guests and review their recorded IP/location and network details, like other profiles.
- Owner and Queen can view recent IP-derived location details for all profiles, including guests. Assistant and Moderator badges can view IP/location details on member profiles only and do not grant admin-console access. IP geolocation is approximate and can be inaccurate for VPNs or mobile networks.
- Owner, Queen, Assistant, and Moderator can turn their own auto reply on or off in their profile. It is off by default; eligibility and preference are checked and saved on the server.
- Administrators can create managed live profiles with normal user profile fields (including an admin-set birthday that determines the displayed age), always-on/6-hour/12-hour/daily timezone schedules, and limited greeting auto-replies. The pure, replaceable reply engine uses short, simple, casual responses where appropriate; repeated greeting-only messages get a light, increasingly exasperated response and then no further reply until the member says something else. Greeting streaks are derived from recent conversation messages, so the behavior works across serverless requests. When a bot or its admin-managed session has a member's DM open, auto-replies pause only for that member, so the operator can reply directly; replies resume for them when the DM is closed. Replies are persisted after the original message is acknowledged and sent after a brief randomized delay, so ordinary messages skip reply work and do not wait on it. Sensitive situations remain supportive and clear. Duration schedules can be restarted without changing profile details. Unrecognized or identity questions receive no automatic response; administrators can review the latest direct messages in the Live Bots panel and use **Go** to open the full chat in a time-limited managed session.
- Admins can set or reset each Live Bot's login password from its management card. The bot can then sign in through the normal username/password form; share credentials only with trusted people because sign-in grants full access to the bot profile and its chats. Passwords are bcrypt-hashed and never returned by admin APIs.
- Adult-topic auto-replies are available only from female Live Bots when the member's saved birth date indicates they are at least 18. They trigger only after the member starts an adult topic; age and bot configuration are checked on the server.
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

Vercel uses the native WebSocket route. Enable Fluid Compute and set `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_SETUP_KEY` in Vercel for Production and Preview, then redeploy. Set `ENABLE_ADMIN_BOOTSTRAP=true` only during initial admin setup, then disable it. Add `IPINFO_TOKEN` if you want enriched location details in the admin profile modal; it is private and used only by the server. MongoDB stores presence and message history; the route polls MongoDB every two seconds for cross-instance messages/presence and the client renews an authenticated presence lease over HTTP, so no Redis provider is required. Connections reconnect automatically at the function duration limit.
