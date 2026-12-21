# Aghaniya Enterprises LLP — Complete Project Analysis, Architecture & Deployment Guide

> **Scope:** Standalone customer-facing web platform (`aghaniya-user/`) for **Aghaniya Enterprises LLP** (`https://aghaniyaenterprises.com`), currently maintained on branch `aghaniya-hostinger` and built for static Apache/LiteSpeed hosting on **Hostinger**.

---

## 1. Executive Summary

`aghaniya-user` is a static, client-side **React 19 + TypeScript + Vite** Single Page Application (SPA) with **no backend database or Firebase runtime dependency**. All product catalogs, branch locations, partner metadata, team profiles, and testimonials are bundled cleanly as TypeScript data modules, while customer-facing lead capture forms are dynamically configurable via environment variables to operate in any of four modes:

1. **Hosted Embedded Iframe** (e.g., Pingzen hosted forms at `https://app.pingzen.in/apply/...` or pasted `<iframe>` HTML)
2. **External Link CTA** (pasted `<a href="...">...</a>` HTML or `link:` URL)
3. **JSON Webhook Integration** (dedicated `VITE_WEBHOOK_*_URL` or `webhook:`-prefixed / auto-detected webhook URLs)
4. **Standalone Local Mode** (records reference IDs in browser `localStorage` when unconfigured)

In addition to standard SPA routing, the build output includes full **AI Readiness & Agent-Native publishing**: `robots.txt` with `Content-Signal`, dynamic `sitemap.xml`, `llms.txt`, per-route static Markdown files (`*.md`) served automatically on `Accept: text/markdown`, RFC 8288 `Link` HTTP headers, multi-type JSON-LD structured data, a non-JS SEO fallback without FOUC, real HTTP `404` responses for unknown routes, and browser WebMCP tools backed by `/.well-known/mcp/server-card.json`.

---

## 2. Repository Layout

```text
aghaniyaa/
├── .github/
│   └── workflows/
│       └── deploy.yml                # GitHub Actions build workflow (on push to `main`)
├── .gitignore                        # Root ignore rules (whitelists .well-known/*.json)
├── PROJECT_ANALYSIS.md               # This architecture, runtime, and deployment guide
├── README.md                         # Repository overview
└── aghaniya-user/                    # Standalone Vite + React web application
    ├── .env                          # Default environment variables (tracked in Git)
    ├── .env.development              # Optional dev overrides (keys commented out)
    ├── .env.production               # Optional prod overrides (keys commented out)
    ├── .gitignore                    # App-level ignore rules
    ├── README.md                     # App-specific quick start
    ├── index.html                    # HTML shell, SEO meta, JSON-LD @graph, non-JS fallback
    ├── package.json                  # Dependencies and npm build/packaging scripts
    ├── postcss.config.js             # PostCSS pipeline
    ├── tailwind.config.js            # Tailwind theme tokens and class-based dark mode
    ├── tsconfig*.json                # TypeScript project configuration
    ├── vite.config.ts                # Vite build, @/ alias, manual Rollup chunks
    ├── hostinger-public_html.zip     # Generated Hostinger upload archive (ignored by Git)
    ├── dist/                         # Production build output (ignored by Git)
    ├── public/                       # Static assets copied verbatim to dist/
    │   ├── .htaccess                 # Apache/LiteSpeed routing, 404s, Link headers, MD negotiation
    │   ├── .nojekyll                 # Disables Jekyll processing if hosted on static mirrors
    │   ├── .well-known/
    │   │   ├── mcp.json              # WebMCP summary descriptor
    │   │   └── mcp/
    │   │       └── server-card.json  # WebMCP server card manifest
    │   ├── 404.html                  # Real static 404 page served by ErrorDocument 404
    │   ├── llms.txt                  # LLM-readable site index (llmstxt.org format)
    │   ├── *.md                      # Static Markdown mirrors (index, about, loans, contact, etc.)
    │   ├── Aghaniya logo.svg         # Brand logo
    │   ├── assets/                   # Banner/hero imagery
    │   ├── director/                 # Leadership imagery
    │   └── logos/                    # Banking & NBFC partner logos
    ├── scripts/
    │   ├── fix-assets-case.cjs       # Ensures dist/assets folder casing is lowercase
    │   ├── generate-404.js           # Preserves public/404.html (or creates fallback)
    │   ├── generate-sitemap.cjs      # Builds dist/sitemap.xml & dist/robots.txt
    │   ├── package-hostinger.cjs     # Validates dist/.htaccess and builds hostinger-public_html.zip
    │   └── updatePartners.cjs        # Utility script for partner asset maintenance
    └── src/
        ├── App.tsx                   # React Router routes and shared shell
        ├── main.tsx                  # Registers WebMCP tools & mounts React 19 root
        ├── index.css / App.css       # Global Tailwind styles & theme variables
        ├── data/                     # Static datasets (loanOptions, partners, teamMembers, testimonials)
        ├── lib/                      # Business utilities (brandLinks, leads, stats, branches, webmcp, storage, utils)
        ├── components/               # Reusable components, layout/, contact/, ui/
        └── pages/                    # Route page components
```

---

## 3. Technology Stack & Build Tooling

### Core Dependencies (`aghaniya-user/package.json`)

| Category | Packages | Version |
|---|---|---|
| Core UI Runtime | `react`, `react-dom` | `^19.2.0` |
| Routing | `react-router-dom` | `^7.18.8` |
| Language & Build | `typescript`, `vite`, `@vitejs/plugin-react` | `~5.9.3`, `^7.3.8`, `^5.1.1` |
| Styling | `tailwindcss`, `postcss`, `autoprefixer`, `tailwind-merge`, `clsx`, `class-variance-authority` | `^3.4.19` |
| UI Primitives | `@radix-ui/react-dialog`, `react-dropdown-menu`, `react-label`, `react-radio-group`, `react-select`, `react-slot`, `react-tabs` | `^1.1.x` – `^2.2.x` |
| Icons & Motion | `lucide-react`, `framer-motion` | `^0.561.0`, `^12.23.26` |

### Bundling & Optimization ([vite.config.ts](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/vite.config.ts))
- **Path Alias:** `@` resolves to `aghaniya-user/src`.
- **Base Path:** Configurable via `VITE_BASE_PATH` (defaults to `/`).
- **Manual Chunk Splitting:**
  - `react-vendor`: `react`, `react-dom`, `react-router-dom`
  - `ui-vendor`: Radix UI primitives + `lucide-react`
  - `motion`: `framer-motion`

### Styling System ([tailwind.config.js](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/tailwind.config.js))
- Class-based dark mode (`darkMode: ["class"]`).
- Semantic HSL color variables (`--background`, `--foreground`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--chart-1..5`) and dynamic border-radius tokens (`--radius`).

---

## 4. Application Runtime & Routing Architecture

### Boot Sequence ([main.tsx](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/main.tsx))
1. Calls `registerWebMcpTools()` from [webmcp.ts](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/lib/webmcp.ts) so in-browser AI agents see `navigator.modelContext` tools immediately if supported.
2. Hydrates/mounts `<App />` into `<div id="root">`, replacing `#ssr-fallback`.

### Shell & Routes ([App.tsx](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/App.tsx))
`<BrowserRouter basename={import.meta.env.BASE_URL}>` wraps:
- `<ScrollToTop />`
- `<Header />` (persistent navigation header)
- `<main className="flex-grow pt-16 md:pt-20">` containing `<Routes>`
- `<Footer />`, floating `<EMICalculatorButton />`, and floating `<WhatsAppButton />`

#### Active Routes

| Path | Page Component | Purpose |
|---|---|---|
| `/` | `Home` | Hero `BannerSlider` (`<h1>` on slide 0), stats, featured loans, partner marquee, CTA |
| `/about` | `About` | Company story, mission, leadership overview |
| `/contact` | `Contact` | Contact hero, interactive `ContactFormCard`, Pune & Navi Mumbai branches, map |
| `/loans` | `Loans` | Searchable/filterable catalog of all loan offerings |
| `/loans/:loanType` | `LoanDetail` | Product details (`LoanForm`), features, eligibility, documents, CTA & application |
| `/emi-calculator` | `EMICalculator` | Interactive loan EMI, interest, and total repayment calculator |
| `/our-team` | `OurTeam` | Founders and leadership profiles |
| `/careers` | `Careers` | Company culture and job application form |
| `/testimonials` | `Testimonials` | Client testimonials |
| `/partners` | `Partners` | Partner banks and NBFCs showcase |
| `/privacy-policy` | `PrivacyPolicy` | Privacy policy page |
| `/terms` | `TermsOfService` | Terms of service & indicative rate disclaimers |
| `*` | `<Navigate to="/" replace />` | Client-side SPA fallback for unknown paths |

*(Inactive/commented routes currently disabled in `App.tsx`: `/credit-cards`, `/becomedsa`, `/certificates-awards`, `/media`.)*

---

## 5. Static Content & Data Architecture

Because all backend/Firebase connections were removed, runtime data comes synchronously from TypeScript modules:

- **[stats.ts](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/lib/stats.ts):** Exports `defaultStats` (`experience: '10+'`, `partners: '10+'`, `cities: '10+'`, `loansDisbursed: '₹100 Cr+'`, Pune Head Office details, and 36 `loanProducts` with routes, starting rates, eligibility, and documents) plus `subscribeToStats()`.
- **[branches.ts](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/lib/branches.ts):** Exports `defaultBranches` (Navi Mumbai, Sector 17, Vashi) and `subscribeToBranches()`.
- **`src/data/`:**
  - `loanOptions.ts`: Extended UI metadata (icons, category tags) merged with `defaultStats.loanProducts` in `LoanDetail.tsx`.
  - `partners.ts`: Bank/NBFC partner names, logos, and color classes.
  - `teamMembers.ts` & `testimonials.ts`: Team bio and client review data.

---

## 6. Environment-Driven Forms & Lead Submission Architecture

Form routing and submission behavior are centralized in [brandLinks.ts](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/lib/brandLinks.ts), [leads.ts](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/lib/leads.ts), and [HostedLeadFormFrame.tsx](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/components/HostedLeadFormFrame.tsx).

### Environment Precedence
- **[aghaniya-user/.env](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/.env)** defines default values (`VITE_WEBSITE_LEAD_HREF`, `VITE_META_ADS_LEAD_HREF`, `VITE_CONTACT_HREF`, `VITE_CAREERS_HREF`).
- **[aghaniya-user/.env.development](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/.env.development)** and **[aghaniya-user/.env.production](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/.env.production)** keep override keys **commented out** so `.env` values are never shadowed by empty keys.
- Real OS/Hostinger build environment variables still take highest precedence over all `.env*` files.

### Supported `.env` Variables

| Variable | Flow / Purpose |
|---|---|
| `VITE_WEBSITE_LEAD_HREF` | Loan applications (`LoanForm.tsx`) and DSA form (`BecomeDSA.tsx`) |
| `VITE_META_ADS_LEAD_HREF` | Short Meta Ads form URL (also acts as fallback if `VITE_WEBSITE_LEAD_HREF` is blank) |
| `VITE_CONTACT_HREF` | Contact inquiry form (`ContactFormCard.tsx`) |
| `VITE_CAREERS_HREF` | Job application form (`Careers.tsx`) |
| `VITE_WEBHOOK_WEBSITE_URL`, `VITE_WEBHOOK_META_ADS_URL`, `VITE_WEBHOOK_CONTACTS_URL`, `VITE_WEBHOOK_JOB_APPLICATION_URL` | Optional dedicated HTTP `POST` webhook endpoints |
| `VITE_WEBHOOK_SECRET` | Optional shared secret sent in `X-Webhook-Secret` header |

### Resolution Flow (`resolveLeadFormConfig`)

```mermaid
flowchart TD
    A["Env Value for Flow (website, meta_ads, contacts, job_application)"] --> B{"Contains <iframe> HTML?"}
    B -- Yes --> C["Extract src, title, height; append prefill; mode = iframe"]
    B -- No --> D{"Contains <a href=...> HTML or link:?"}
    D -- Yes --> E["Extract href and link label; mode = link"]
    D -- No --> F{"webhook: prefix, webhook URL pattern, or VITE_WEBHOOK_*_URL?"}
    F -- Yes --> G["Native React form + fetch POST JSON via saveLeadAsync(); mode = webhook"]
    F -- No --> H{"Plain http(s) / relative URL?"}
    H -- Yes --> I["Auto-append embed=1 + prefill; mode = iframe"]
    H -- No --> J["Native React form saving to localStorage; mode = standalone"]
```

### Security & UX Behavior
- **URL Validation:** `isSafeUrl()` only permits `http://`, `https://`, or root-relative `/` paths (blocking `javascript:` or `data:` payloads).
- **Hidden Hosted URL UI:** `HostedLeadFormFrame` renders the iframe directly inside the page card without displaying a visible external URL link underneath in `iframe` mode.
- **Prefill Support:** `LoanForm` passes `{ mobile: initialMobile, reason: loanType }` (preserving prefilled phone numbers from `LeadCaptureModal`).
- **Webhook Payload:** When `mode === 'webhook'`, `saveLeadAsync()` sends a JSON `POST` with `{ id, event: "${flow}.submitted", flow, category, timestamp, source: "aghaniya-corporate-site", data }` and headers `Content-Type: application/json`, `X-Webhook-Flow`, `X-Webhook-Event`, and optional `X-Webhook-Secret`.

---

## 7. SEO, Performance & AI Readiness Architecture

### Zero-FOUC Non-JS HTML Fallback ([index.html](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/index.html))
- `<div id="root"><div id="ssr-fallback">...</div></div>` contains semantic `<header>`, `<nav>`, `<main>` (single `<h1>`, `<h2>`/`<h3>` loan headings, Pune/Navi Mumbai branch details), and `<footer>` linking `/about`, `/contact`, `/privacy-policy`, and `/terms`.
- An inline synchronous `<script>` adds `js-enabled` to `<html>` before `<body>` parses, paired with `html.js-enabled #ssr-fallback` and `@media (scripting: enabled)` visually-hidden CSS.
- **Result:** Human users with JS enabled experience zero raw HTML flash before React mounts, while non-JS HTTP crawlers and screen-readers receive the complete structured document.

### Structured Data & Discovery
- **JSON-LD `@graph`:** Combines `Organization`, `FinancialService`, `LocalBusiness` (Head Office Pune + Navi Mumbai Branch), `WebSite`, and `ItemList` (Core Loan Products).
- **Head `<link>` Tags & HTTP `Link` Headers:** Advertise `canonical`, `/llms.txt` (`rel="llms"`), `/index.md` (`rel="alternate" type="text/markdown"`), `/sitemap.xml` (`rel="sitemap"`), and `/.well-known/mcp/server-card.json` (`rel="mcp-server-card"`).
- **Dynamic Client SEO ([SEO.tsx](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/components/SEO.tsx)):** Updates `<title>`, meta description/keywords, Open Graph/Twitter tags, and `<link rel="canonical">` per route.

### Agent-Native Markdown & WebMCP
- **`public/llms.txt` + 11 `public/*.md` files:** Clean Markdown mirrors of all public pages.
- **Apache Content Negotiation ([`.htaccess`](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/public/.htaccess)):** Adds `text/markdown; charset=utf-8`, appends `Vary: Accept`, and rewrites requests with `Accept: text/markdown` to `/index.md`, `/$1.md`, or `/loans.md`.
- **WebMCP ([webmcp.ts](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/src/lib/webmcp.ts)):** Registers `list_loan_products`, `calculate_emi`, and `get_contact_branches` on `navigator.modelContext`, matching `public/.well-known/mcp/server-card.json`.

---

## 8. Build Pipeline & Packaging

Running `npm run build` / `npm run build:prod` / `npm run package:hostinger` inside `aghaniya-user/` executes the following pipeline:

1. **Type Check:** `tsc -b` validates TypeScript across `tsconfig.app.json` and `tsconfig.node.json`.
2. **Vite Production Bundle:** `vite build` bundles JS/CSS into `dist/assets/` and copies `public/` (including dotfiles `.htaccess`, `.well-known/`, `*.md`, `llms.txt`, `404.html`) into `dist/`.
3. **Postbuild Hooks (`npm run postbuild`):**
   - `scripts/generate-404.js`: Copies and preserves `public/404.html` into `dist/404.html` (only generates an SPA clone if `public/404.html` does not exist).
   - `scripts/fix-assets-case.cjs`: Ensures `dist/assets` is exact lowercase `assets` for Linux Apache case sensitivity.
   - `scripts/generate-sitemap.cjs`: Combines `STATIC_ROUTES` (11 routes) with `/loans/*` routes parsed from `src/lib/stats.ts` (36 routes) to generate `dist/sitemap.xml` (47 routes) and `dist/robots.txt` (with `Content-Signal: search=yes, ai-input=yes, ai-train=yes`).
4. **Hostinger Archive (`scripts/package-hostinger.cjs`):** Verifies `dist/.htaccess` is present and packages all `dist/` contents (including hidden dotfiles) into `aghaniya-user/hostinger-public_html.zip`.

---

## 9. Deployment Workflows

### Option A: Hostinger Web Hosting (Git / Vite Preset)
1. **Repository Branch:** `aghaniya-hostinger`
2. **Root Directory:** `aghaniya-user`
3. **Build Command:** `npm run build` *(automatically triggers `postbuild`)*
4. **Output Directory:** `dist`
5. **Environment Variables (Optional):** Configured values in `aghaniya-user/.env` are used by default; setting `VITE_*_HREF` or `VITE_WEBHOOK_*` in Hostinger overrides `.env` at build time (requires redeploy after edits).

### Option B: Manual Hostinger `public_html/` Zip Upload
1. Run `npm --prefix aghaniya-user run package:hostinger`.
2. Upload `aghaniya-user/hostinger-public_html.zip` into Hostinger File Manager (`public_html/`).
3. Extract directly inside `public_html/` and verify `.htaccess` and `.well-known/mcp/server-card.json` exist at web root.

### Apache / LiteSpeed Routing Rules ([`.htaccess`](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-user/public/.htaccess))
- Real files/directories (`-f`, `-d`, `-l`) are served directly.
- Known SPA routes (`about`, `contact`, `loans`, `loans/*`, `emi-calculator`, `our-team`, `careers`, `testimonials`, `partners`, `privacy-policy`, `terms`) rewrite internally to `/index.html` with HTTP `200`.
- Unrecognized URLs hit `RewriteRule . - [R=404,L]` and render `ErrorDocument 404 /404.html` with a true HTTP `404` status.
- Cache policy: `no-cache, no-store, must-revalidate` on `.html`; `max-age=31536000, immutable` on hashed `.js`/`.css`; `max-age=2592000` on static images/fonts.
- Security headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, plus Gzip compression.

### Option C: GitHub Actions ([`.github/workflows/deploy.yml`](file:///Users/ma-24/Downloads/new/aghaniyaa/.github/workflows/deploy.yml))
- Triggers on push to `main` (working directory `aghaniya-user`, Node 20).
- Generates `.env.production` from `${{ secrets.VITE_*_HREF }}`, runs `npm run package:hostinger`, and uploads `hostinger-public_html.zip` as a workflow artifact.

---

## 10. Local Development & Operational Notes

### Common Commands
```bash
# Install dependencies
cd aghaniya-user && npm install

# Start local dev server (restart after editing .env files)
npm run dev

# Full production build + sitemap/404 generation + Hostinger zip
npm run package:hostinger

# Preview built dist/ locally
npm run preview

# Lint codebase & security audit
npm run lint
npm audit
```

### Observed Caveats & Technical Debt
1. **Cross-Origin Iframe Header Control (`app.pingzen.in`):** When embedding `https://app.pingzen.in/apply/TEN-AEL-004?...`, browser Same-Origin Policy prevents `aghaniya-user` from modifying DOM elements rendered inside `app.pingzen.in` (such as the top brand badge or flow tabs). Removing those requires updating `app.pingzen.in`'s `?embed=1` view or using a webhook URL (`VITE_CONTACT_HREF=webhook:...`) with `aghaniya-user`'s native forms.
2. **GitHub Actions vs Active Branch:** `.github/workflows/deploy.yml` targets `main` and overwrites `.env.production` with GitHub Secrets. If deploying from `main`, ensure those four secrets are populated in GitHub so empty values do not override `.env`.
3. **Legacy Lint Warnings/Errors:** `npm run lint` passes cleanly on all current layout/form integration files (`brandLinks.ts`, `leads.ts`, `HostedLeadFormFrame.tsx`, `ContactFormCard.tsx`, `LoanForm.tsx`, `Careers.tsx`, `BecomeDSA.tsx`), but 10 pre-existing ESLint errors remain in untouched legacy files (`PartnerCard.tsx`, `button.tsx`, `input.tsx`, `textarea.tsx`, `loanOptions.ts`, `Home.tsx`, `Loans.tsx`).
4. **Legacy README References:** Root `README.md` still mentions CIBIL Check, while `aghaniya-user/README.md` mentions `src/components/admin/`—both features were previously removed and no longer exist in `src/`.
