# Goszip design system

Use this guide for every new Goszip screen and feature. Read it with the product notes before changing layout or interaction patterns.

## Visual hierarchy

1. The active conversation or room owns the screen.
2. The member name and room name are the strongest labels in the header.
3. Actions stay compact and secondary; use a small icon button with a clear accessible name.
4. Decorative motion and color should communicate state or rank, never compete with message content.

## Tokens and surfaces

- Canvas: `#090b0e`.
- Sidebar and header: `#0f1216`.
- Raised composer and cards: `#171b20` / `#101317`.
- Primary accent: amber and orange for focus and primary actions.
- Text: warm off-white for primary, neutral gray for metadata, rose only for errors.
- Prefer thin white-alpha borders and low-contrast surface changes over large shadows or heavy gradients.

## Layout rules

- Keep one full-height app canvas and prevent the page itself from scrolling.
- Keep the sidebar open as a fixed column on desktop. On mobile, show it as a slide-over with a dimmed scrim and clear close affordance. Choosing a destination closes the mobile drawer.
- Start at a public, animated Goszip home page. Authentication begins only after the visitor chooses to enter. Confirm sign-out before clearing the session.
- Keep the selected sidebar tab and active chat or room in URL parameters; reuse in-memory histories when a member switches between already loaded destinations.
- Keep chat content centered and readable; message width should remain bounded on desktop and nearly full width on phones.
- Avatars use a square source, a stable 1:1 crop, and a small set of fixed sizes.
- Put birthdays on the Lounge wall. Do not add birthday cards or icons to direct-message headers.
- Keep media actions beside the composer. The image action opens a compact menu for image/GIF upload or YouTube link search. Audio upload remains unchanged.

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
- The composer textarea does not use the global square focus outline. Its rounded container supplies the focus ring.
- Room creation offers the fixed icon set. Private rooms are invite-only and password-gated. Admins can update a room’s text/image banner and icon, or soft-delete it.
- One-time media is ephemeral: JPG, PNG, WebP, GIF, or supported audio up to 1 MB. It is not saved. Images remain in page memory until reload; audio behavior remains unchanged.

## Before adding a new pattern

- Prefer an existing sidebar row, profile modal, birthday wall row, message bubble, or compact icon button.
- Do not add a new accent color, badge size, modal style, or animation curve without updating this guide and `AGENTS.md`.
- Keep user-visible copy short, specific, and honest about online status and ephemeral delivery.
