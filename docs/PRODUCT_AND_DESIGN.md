# Goszip Product & Architecture Notes

## Core Capabilities

- **Landing (`/`) & Chat Workspace (`/chat`)**: Animated editorial landing page introducing Goszip features with a unified Light (**Warm Frost**) and Dark (**Midnight Glass**) theme switcher (`ThemeToggleButton`). Legacy `/?tab|room|chat` query URLs redirect into `/chat?...`.
- **Presence & Availability**: Sidebar shows `Chats`, `Rooms`, and `All users` (`Online` + dimmed `Offline` with 1-minute inactivity grace period). Availability status (`Free`, `Offline`, `DND`) enforces `offline` presence hiding and `dnd` DM initiation blocks on both UI and server (`403`).
- **Ephemeral Persistence & TTLs**:
  - Direct messages (`ChatMessage`): **3-day TTL** (DM special effects expire after **5 minutes**).
  - Room messages (`ChatRoomMessage`): **1-day TTL** (soft room deletes preserve room TTL cleanup).
  - Media assets (`MediaAsset`): **3-hour TTL** for room media, **3-day TTL** for DM media, streamed via HMAC-signed `/api/chat/media/[id]` backed by multi-app lowest-usage UploadThing routing (`remoteAppId` + auto-prune) with R2/MongoDB fallbacks.
  - View-once images (`ViewOnceLightbox`): Protected 10-second `<canvas>` playback immediately consumed and purged (`POST /api/chat/media/[id]/consume`).
- **Room Presence & Moderation**:
  - Default auto-joined room: `Lounge` (profanity filter ON by default); admins can create custom public, private, filtered, unfiltered, or Scribble rooms as needed.
  - Per-room `onlineCount` tracks ONLY members actively inside that room and automatically deducts users who leave, switch rooms, open DMs, or enter `/live` Arena games/rooms.
  - Client-side O(1) `localStorage`-cached EN/HI/TE profanity guard (`ProfanityBanner`) mounts only when enabled for the active room.
  - **Anonymous Confessions**: Room composers support an animated lightning-bordered anonymous mode (`anonymous: true`) hiding author identity from members while revealing `Anonymous · <username>` to admins (`hasAdminAccess`).
- **Chat Games & Scribble**:
  - `+` menu launches lightweight interactive chat games (`Tic-Tac-Toe`, `Rock Paper Scissors`, `Roll a Die`, `Coin Flip`, `Checkers`, `Memory Match`, `Quick UNO`, `Blackjack`, `2 Truths 1 Lie`, `Word Scramble`, `Quick Group Poll`), capped at 1 unfinished game per sender per conversation with instant finished-game cleanup.
  - **Scribble** rooms (`roomType: 'scribble'`) lock entry while playing, stream batched strokes, support mobile `touch-action`, and render a live Scorecard.
- **Standalone Live Studio (`/live` & `/live/[code]`)**:
  - **Collaborative Whiteboard** (`wb:event`) and **Multiplayer Live Games** (`Full UNO (2–12P)`, `Ludo (2–4P)`, `Space Shuttle Duel`, `Snakes & Ladders`) run over Socket.io/WebSocket with **zero database message traces**.
  - Live Games use `LiveGameLobby` so joined players gather cleanly until the host triggers **Start Match**.
  - WebRTC **Watch Parties**, **Video Rooms**, and **Voice Rooms** display a TURN configuration badge (`Turn-required` notice) when TURN credentials are unavailable for cross-network relay.
- **Owner Tracker Console (`/admin`)**:
  - Grants access to `admin` role and `queen` badge holders (`hasAdminAccess`).
  - **Overview**: 7-day message/signup chart, country breakdown, and live/stale/completed health cards.
  - **Games Tracker**: Unified real-time list of active `Running`, `Stale`, and `Done` games across Live Studio (`/live`), Scribble rooms, and embedded chat games with per-item and bulk (`Purge Stale`, `Clear Done`, `Delete All`) controls.
  - **Cleanup & Storage**: Broadcast push announcements (`AdminBroadcast`), Clear all wall chats, Clear all personal chats, and total + per-app UploadThing storage usage bars & cleanup controls.
  - **Accounts**: Badge granting/removal, owner toggle, and account deletion.
- **PWA, Status Bar Theme & Media**:
  - Installable standalone Web App (`src/app/manifest.ts`, `PwaProvider`) with rasterized icons & audio stored inside `public/` (`public/icons/icon-192x192.png`, `icon-512x512.png`, `icon-maskable-512x512.png`, `apple-touch-icon.png`, `badge-96x96.png`).
  - `public/sw.js` uses chunk-wise caches (`goszip-next-chunks-v1` for `/_next/static/*`, `goszip-public-media-v1` for `public/` icons/audio/PFPs/roles, `goszip-images-v1` SWR for `/_next/image`, and network-first `goszip-pages-v1` navigation fallback), bypassing `/api/*`, WebSockets, and cross-origin YouTube/media hosts.
  - Dynamic `<meta name="theme-color">` and `apple-mobile-web-app-status-bar-style` sync pre-paint and on every theme switch (`#0B0D12` Dark / `#F4F2EE` Light) for seamless Android/iOS status bars.
  - SW notification deep-linking (`goszip:notification-click`), launcher app badge sync, and YouTube `MediaMetadata` artwork/controls (`play`, `pause`, `stop`, `previoustrack`, `nexttrack`).
