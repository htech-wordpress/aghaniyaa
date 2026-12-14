# UI Design System — `aghaniya-admin`

## 1. Architecture Overview

The design system is organized into three CSS layers imported in exact cascade order in [src/index.css](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-admin/src/index.css):

1. [src/styles/tokens.css](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-admin/src/styles/tokens.css) — Core scales (typography, spacing, layout dimensions, breakpoints, border radii, elevations, focus rings, transitions, z-index layers, brand accents).
2. [src/styles/themes.css](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-admin/src/styles/themes.css) — Semantic light (`:root`, `.light`) and dark (`.dark`) HSL theme variables.
3. [src/styles/globals.css](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-admin/src/styles/globals.css) — Base element styling, accessible `:focus-visible` outlines, and `@media (prefers-reduced-motion: reduce)` support.

All semantic tokens are mapped into Tailwind utility classes in [tailwind.config.js](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-admin/tailwind.config.js).

---

## 2. Color Tokens (Semantic HSL Channels)

| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--background` | `210 25% 98%` | `224 28% 8%` | App canvas background |
| `--foreground` | `222 47% 11%` | `210 25% 96%` | Primary body & heading text |
| `--card` / `--popover` | `0 0% 100%` | `224 24% 11%` / `12%` | Elevated card & popover surfaces |
| `--primary` | `221 83% 53%` | `217 91% 60%` | Primary interactive controls & focus rings |
| `--secondary` | `210 20% 94%` | `222 20% 18%` | Secondary buttons & surfaces |
| `--muted` / `--muted-foreground` | `210 20% 95%` / `215 16% 45%` | `222 20% 17%` / `215 16% 64%` | Subtle backgrounds & secondary text |
| `--destructive` | `0 72% 51%` | `0 68% 54%` | Errors, delete & reject actions |
| `--success` / `--success-subtle` | `142 71% 38%` / `142 76% 94%` | `142 69% 48%` / `142 50% 16%` | Approved, active, completion indicators |
| `--warning` / `--warning-subtle` | `38 92% 45%` / `45 93% 93%` | `38 92% 55%` / `38 60% 17%` | Contacted, negotiation, capacity alerts |
| `--info` / `--info-subtle` | `217 91% 54%` / `214 95% 93%` | `217 91% 62%` / `217 55% 18%` | New leads, informational banners |
| `--border` / `--input` | `214 24% 89%` / `86%` | `222 18% 20%` / `24%` | Card borders & form input outlines |
| `--sidebar*` | `0 0% 100%` | `224 26% 10%` | Sidebar surface, border, and active accent |
| `--chart-1..5` | Cobalt, Emerald, Amber, Violet, Rose | Tuned dark luminance | Recharts series colors |

---

## 3. Typography, Spacing & Layout Tokens

- **Fonts:** `--font-sans` (`Inter`, system UI stack), `--font-mono` (system monospace).
- **Type Scale:** `--text-xs` (`0.75rem`) through `--text-3xl` (`1.875rem`).
- **Radii:** `--radius-sm` (`6px`), `--radius-md` (`8px`), `--radius-lg` (`12px`), `--radius-xl` (`16px`).
- **Elevations:** `--shadow-xs`, `--shadow-sm`, `--shadow-md`, `--shadow-lg` (automatically darkened in `.dark`).
- **Layout Dimensions:** `--sidebar-width` (`16rem`), `--sidebar-collapsed-width` (`4.5rem`), `--header-height` (`3.75rem`), `--content-max-width` (`80rem`), `--container-max-width` (`90rem`).
- **Breakpoints:** `360px`, `640px`, `768px`, `1024px`, `1280px`, `1440px`.

---

## 4. Theme Management

- Managed by [ThemeProvider](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-admin/src/contexts/ThemeContext.tsx) and [useTheme](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-admin/src/hooks/useTheme.ts).
- Persists preference in `localStorage` (`aghaniya_admin_theme`) and toggles `.light` / `.dark` on `document.documentElement`.
- Accessible directly from the top application bar and the login screen.
