# Goszip design system

Use this guide for every new Goszip screen and feature. Read it with the product notes before changing layout or interaction patterns.

## Visual hierarchy

1. The active conversation or room owns the screen.
2. The member name and room name are the strongest labels in the header.
3. Actions stay compact and secondary; use a small icon button with a clear accessible name.
4. Decorative motion and color should communicate state or rank, never compete with message content.

## Tokens and surfaces

- Canvas: `#090b0e`.
- Sidebar and panels: `#0f1216`; floating chat headers and composer use translucent frosted glass over `#090b0e`.
- Raised composer and cards: `#171b20` / `#101317`.
- Primary accent: amber and orange for focus and primary actions.
- Text: warm off-white for primary, neutral gray for metadata, rose only for errors.
- Prefer thin white-alpha borders and low-contrast surface changes over large shadows or heavy gradients.

## Layout rules

- Keep one full-height app canvas synced to `visualViewport` (`--chat-vh` height and `--chat-top` offset) so mobile keyboards on both Android and iOS Safari keep the header, active message bottom, and composer aligned without page scroll.
- Keep the sidebar open as a fixed column on desktop. On mobile, show it as a slide-over with a dimmed scrim and clear close affordance. Choosing a destination closes the mobile drawer.
- Start at a public, animated Goszip home page. Authentication begins only after the visitor chooses to enter. Confirm sign-out before clearing the session.
- Keep the selected sidebar tab and active chat or room in URL parameters; reuse in-memory histories when a member switches between already loaded destinations.
- Members land in the Lounge by default. Opening a personal direct chat keeps the active room mounted behind it and renders `DirectChatOverlay` on top; minimizing shrinks it down to the bottom-left dock beside the mobile hamburger (first slot reserved for minimized YouTube playback, plus up to two minimized chat PFPs).
- Keep chat content centered and readable; message width should remain bounded on desktop and nearly full width on phones.
- Avatars (`UserAvatar`) use a square source, circular 1:1 crop, fixed size tokens, and subtle static GPU glowy gender rings (`avatar-ring-male` blue, `avatar-ring-female` pink, `avatar-ring-neutral` yellow), switching automatically to hairline `.avatar-ring-thin` (`0.75px`) inside room chat feeds (`size="xxs"` / `thinRing`).
- Avoid `backdrop-filter` blur across UI surfaces so scrolling and interactions stay lightweight and responsive on mobile: `RoomWorkspace` and `DirectChatOverlay` use floating split opaque header pills with warm-amber contour glow (`.ios-glass-pill`, `#151920` dark / `#ffffff` light), while `ChatComposer` uses a minimal solid docked footer section (`.chat-footer-dock`, `#090b0e` dark / `#ffffff` light) with shadow-free solid composer input, send button, menu tiles, and footer badges (`.ios-glass-composer`, `.ios-send-btn`, `.ios-glass-popover`, `.ios-glass-menu-tile`, `.ios-glass-chip`) across both dark and light modes.
- Viewing a member's profile (`ProfileModal`) renders a subtle GPU-composited confetti-net hero backdrop (`.profile-confetti-hero`) behind the avatar, name, badges, and (when viewing someone else) a direct **Message** pill button (`.ios-glass-pill`); viewing another member uses an opaque panel (`.ios-glass-panel`) and opaque tiles (`.ios-glass-tile`) with warm-amber contour glow displaying **Gender** and **Age** right before **Birthday** and **Member since**.
- Put birthdays on the Lounge wall. Do not add birthday cards or icons to direct-message headers.
- Keep media and special effect actions inside the composer share button (`ImagePlus`). Opening it shows spaced tiles for Image/GIF upload, inline Voice recording (`MediaRecorder`), YouTube link search, and (only in personal DMs) Screen effects; clicking Screen effects opens the 4×4 effect grid for persistent 5-minute DM effects with GPU centerpiece, radial burst, confetti ribbons, parallax rain, and screen-edge auras. Selecting Voice recording transforms the composer input box into a pulsing waveform recorder bar with a Cancel (`X`) button directly before Send.

## Badges and motion

- One active custom badge per member; Admin is an account role and takes precedence visually.
- Render badges immediately before the name, at 17px high or smaller, with short text and a title for the full label.
- King: crown glow. Queen: one pulsing heart icon only. Commander: shield pulse. Verified: cool glint. VIP: gem shimmer. Other badges use an identity-tinted soft pulse. Admin uses the full “Admin” label.
- Keep motion subtle and disable it under `prefers-reduced-motion`.

## Interaction and accessibility

- Every icon-only button needs a `title` and `aria-label`.
- Keep visible keyboard focus and use semantic buttons, inputs, and dialog roles.
- The sidebar footer theme menu offers Light, Dark, and System with a compact glass panel and short icon transition. Persist the user's preference locally; System follows `prefers-color-scheme`.
- Avoid nested buttons and make modal backdrops close only when the backdrop itself is clicked.
- Preserve a clear loading, empty, offline, and error state for every async surface.
- Keep the initial main surface in a compact loading state until people and room lists have finished loading; do not flash a zero-count empty chat view.
- The composer textarea does not use the global square focus outline. Its rounded container supplies the focus ring. Keep its font size at `16px` (`text-base sm:text-sm`) on touch screens to prevent iOS Safari focus zoom, and drive auto-sizing (`38px`/`40px` min to `128px` max with conditional internal scroll) declaratively from `draft` state.
- Typing indicators use a compact received-style frosted pill with `.typing-dot` wave animation relayed ephemerally over WebSocket.
- Room creation offers the fixed icon set. Private rooms are invite-only and password-gated. Admins can update a room’s text/image banner, icon, Staff Room member list, or notification switch (hidden for Lounge), or soft-delete custom rooms. `NotificationBell` shows unread DMs and one grouped notification card per enabled room (stacked sender avatars + latest message).
- Uploaded media is temporary and capped at 1 MB: JPG, PNG, WebP, GIF images or inline-recorded voice notes store in UploadThing (via `UPLOADTHING_TOKEN`, with optional R2/MongoDB fallback) alongside `MediaAsset` TTL metadata (`POST /api/chat/media` / signed range `GET /api/chat/media/[id]`), expiring at 3 hours in rooms and 3 days in personal DMs with automatic expired + oldest-first rolling eviction before exceeding quota. `/admin` displays storage usage in a progress bar with a full purge action. All sent messages—including media and DM effects—support reply (click-to-scroll to original message if not deleted) and sender/admin deletion. Special effect DM messages expire after 5 minutes.

## Modular components & lazy loading

- Do not add heavy modals, media pickers, or secondary overlays directly into `ChatRoom.tsx`. Break UI into focused client modules under `src/app/components/chat/`:
  - Core shell: `ChatSidebar.tsx`, `RoomWorkspace.tsx`, `DirectChatOverlay.tsx`, `MessageThread.tsx`, `ChatComposer.tsx`, `NotificationBell.tsx`, `types.tsx`, and `useBackgroundKeepalive.ts`.
  - Lazily loaded via `next/dynamic` (`loading: () => null` or light fallback): `ScreenEffectOverlay.tsx`, `ProfileModal.tsx`, `RoomCreateModal.tsx`, `RoomPasswordModal.tsx`, `RoomSettingsModal.tsx`, `BirthdaysModal.tsx`, `ImageLightbox.tsx`, `YouTubeSearchModal.tsx`, `YouTubePreviewModal.tsx`, `FloatingYouTubePlayer.tsx`, and `ConfirmDialogs.tsx`.
- `GoszipEntry.tsx` dynamically imports `AuthPanel` and `ChatRoom` so unauthenticated landing visitors only download `HomePage`. `AuthPanel.tsx` and `ProfileModal.tsx` dynamically load `ProfileImagePicker.tsx`.

## Before adding a new pattern

- Prefer an existing sidebar row, profile modal, birthday wall row, message bubble, or compact icon button.
- Do not add a new accent color, badge size, modal style, or animation curve without updating this guide and `AGENTS.md`.
- Keep user-visible copy short, specific, and honest about online status and ephemeral delivery.
