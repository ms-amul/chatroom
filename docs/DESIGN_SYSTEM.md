# Goszip Design System

Source specification: [UX.md](file:///c:/Users/rajgo/Documents/Play%20Ground/chatroom/docs/UX.md)

## Visual Direction

Goszip uses an **Atmospheric Frosted Glass + Minimal Editorial** visual language built around two semantic themes switched cleanly via `data-theme`:

1. **Light — Warm Frost (`html[data-theme="light"]`)**:
   - Background & Atmosphere: `#F4F2EE` warm alabaster with soft editorial radial wash (`--background-atmosphere`)
   - Surfaces: `#FFFFFF` (`--surface-primary`), `#F8F7F4` (`--surface-secondary`), `rgba(255, 255, 255, 0.74)` translucent glass (`--glass-bg`)
   - Typography: `#191919` (`--text-primary`), `#686868` (`--text-secondary`), `#929292` (`--text-muted`)
   - Accents & CTAs: `#E87545` coral accent (`--accent`) & `#E87545` primary CTA with `#FFFFFF` label (`--cta-bg` / `--cta-text`)

2. **Dark — Midnight Glass (`:root`)**:
   - Background & Atmosphere: `#0B0D12` deep charcoal with ambient indigo/slate radial glow (`--background-atmosphere`)
   - Surfaces: `#171B24` (`--surface-primary`), `#202532` (`--surface-secondary`), `rgba(23, 27, 36, 0.78)` translucent glass (`--glass-background`)
   - Typography: `#F4F5F8` (`--text-primary`), `#A8AFBD` (`--text-secondary`), `#737C8B` (`--text-muted`)
   - Accents & CTAs: `#6890D8` muted steel-blue accent (`--accent`) & `#547CC7` primary CTA with `#FFFFFF` label (`--cta-bg` / `--cta-text`)

Compatibility aliases (`--gz-surface`, `--gz-surface-2`, `--gz-accent-1/2/3`, `--gz-border`, `--gz-muted`) map cleanly to the core semantic variables in `src/app/globals.css`.

## Surface Hierarchy & Rendering Performance

To balance editorial glass depth with crystal-clear readability and `60fps` mobile scrolling:

- **Solid Sidebars, Header Pills, Modals & Popovers**: `.chat-sidebar`, `.chat-footer-dock`, `.ios-glass-pill` (floating room/DM header pills, housing the mobile sidebar drawer trigger and room/peer header), `.notification-pill`, `.reply-actions` (squarish elevated message action popover), `.ios-glass-panel`, sticky `.ios-glass-panel-header`, and `.ios-glass-popover` (including `+` share menu, Live gear menus, theme picker, and notifications) use solid crisp surfaces (`--surface-primary` / `--surface-secondary` / `--surface-elevated`) with solid message bubbles (`--bubble-sent-bg`, `--bubble-received-bg`) so underlying scrolled text and chat backgrounds never bleed through.
- **Composer & Thread Chrome**: `ChatComposer` places the rounded Send button outside `.ios-glass-composer`, shows the character counter above the box only when nearing the 2000-character limit (`>= 1750`), and `.chat-thread-scroll-fade` softly fades scrolled messages beneath the floating header pills.
- **Blurred Modal Scrims**: `.profile-overlay` dims and blurs behind dialogs and mobile slide-over drawers (`--modal-backdrop-bg` + `blur(10px)`).
- **Thread, Image & Chunk Optimization**: `.msg-row-opt` applies `content-visibility: auto; contain-intrinsic-size: auto 68px;` on message items; `SmartImage` routes any non-GIF `https://` URL (including user-provided PFPs) through Next.js AVIF/WebP resizing (`/_next/image` with automatic passthrough fallback on strict hosts); `ChatSidebar` renders contacts in progressive chunks (`35` per batch); `HomePage` defers 3D `ReferenceGlobe` hydration until idle after initial paint; and slow global CSS attribute selectors (`[class*="bg-[#..."]`) are strictly banned.
- **Chat Wallpapers & Sidebar Weather Backdrops**: Default chat backgrounds use cached SVG patterns (`public/bg/whatsapp-light.svg`, `whatsapp-dark.svg`) with optional admin-configured HTTPS occasion URLs, while `SidebarWeatherBackdrop` renders GPU-only cached SVG weather presets (`sunshine`, `snowfall`, `rainfall`, `thunderstorm`, `cloudy`) clipped inside the sidebar header.
- **CTA Contrast**: Accent CTAs (`.ios-send-btn`, Live room primary buttons) inherit `--cta-bg` + `--cta-text: #FFFFFF` consistently across both themes.

## Typography & Layout

- UI Sans: `Geist`, `Plus Jakarta Sans`, system UI fallback.
- Display accent serif: `Fraunces` for editorial headlines on landing/onboarding surfaces.
- Mobile inputs maintain `16px` font size (`text-base sm:text-sm`) with `--chat-vh` and `--chat-top` `visualViewport` synchronization so soft keyboards never zoom or hide typed messages.
- Gender rings (`UserAvatar`): `male` sky-blue gradient, `female` pink gradient, unset/neutral/other `--accent` tint, auto-thinning inside room threads (`.avatar-ring-thin`).
- Accessibility: All interactive controls provide visible keyboard focus rings (`.gz-accent-ring`), semantic roles (`role="alertdialog"`, `aria-modal`, `aria-live`), and `prefers-reduced-motion` guards.
