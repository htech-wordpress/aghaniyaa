# Aghaniya — User Website

This repository contains the user-facing website for Aghaniya — a financial services platform where customers can learn about loan products, calculate EMIs, and submit loan/contact inquiries.

---

## Table of Contents

- [Features](#features)
- [Quick Start](#quick-start)
- [Environment & Configuration](#environment--configuration)
- [Project Structure](#project-structure)
- [Key Pages & Components](#key-pages--components)
- [Forms & Lead Data Model](#forms--lead-data-model)
- [Assets & Content Guidelines](#assets--content-guidelines)
- [SEO & Analytics](#seo--analytics)
- [Deployment](#deployment)
- [Development Notes](#development-notes)
- [Troubleshooting](#troubleshooting)

---

## Features

- 🏠 **Marketing Pages** — Home, Loans, Loan Detail, About, Contact, Careers
- 🧾 **Loan Application Forms** — Multi-field loan/contact forms with standalone fallback & optional `VITE_*_HREF` external form support
- 🧮 **EMI Calculator** — Client-facing calculator for loan repayments
- 📞 **WhatsApp / Contact Integration** — Quick contact buttons
- 🎯 **Responsive UI** — Built with Tailwind CSS and accessible components

---

## Quick Start

### Prerequisites

- Node.js 18+ and npm

### Install

```bash
npm install
```

### Environment (Optional)

Configure `.env` if linking out to external hosted forms:

```env
VITE_WEBSITE_LEAD_HREF=
VITE_META_ADS_LEAD_HREF=
VITE_CONTACT_HREF=
VITE_CAREERS_HREF=
```

### Run locally

```bash
npm run dev
# Visit http://localhost:5173
```

### Build for production

```bash
npm run build
npm run preview
```

---

## Project Structure

```
src/
├── components/
│   ├── admin/         # small admin helpers used by admin pages
│   ├── layout/        # site header, footer
│   ├── ui/            # design primitives (Button, Input, Select)
│   └── ...            # BannerSlider, LoanForm, TeamPreview, WhatsAppButton
├── lib/
│   ├── brandLinks.ts  # external form href & local fallback helpers
│   ├── branches.ts    # static branch listings
│   ├── leads.ts       # lead helpers used by forms
│   ├── stats.ts       # static stats & loan product definitions
│   └── storage.ts     # lead types
├── pages/             # route pages (Home, Loans, LoanDetail, Contact, Careers...)
├── App.tsx
└── main.tsx
```

---

## Key Pages & Components

- `src/pages/Home.tsx` — Marketing hero, featured loans, partner logos
- `src/pages/Loans.tsx` — List of loan products
- `src/pages/LoanDetail.tsx` — Product detail and `LoanForm` CTA
- `src/pages/Contact.tsx` — Contact form
- `src/pages/Careers.tsx` — Job listings and application
- `src/components/LoanForm.tsx` — Main loan/contact form used across pages
- `src/components/EMICalculator.tsx` — EMI calculation widget (if present)
- `src/components/WhatsAppButton.tsx` — Quick contact trigger

---

## Forms & Lead Data Model

The user site is a standalone corporate frontend that optionally links to hosted external form URLs via `VITE_*_HREF` links.

### Required Lead Fields (website forms)

- `fullName` / `name` (string) — user's name (required)
- `email` (string) — user's email (required)
- `mobile` (string) — phone number (required)
- `loanType` (string) — product selected (if applicable)
- `amount` or `loanAmount` (number|string) — requested loan amount (optional)
- `source` (string) — default to `Website Leads` (helps admin filters)
- `status` (string) — default `New`
- `timestamp` — ISO string assigned at submit (or server time)
- `reason` / `message` (string) — optional user note
- UTM/campaign fields (optional): `utm_source`, `utm_medium`, `utm_campaign`

### Example lead object

```json
{
  "category": "contact",
  "timestamp": "2025-12-24T10:00:00.000Z",
  "data": {
    "fullName": "Sita Verma",
    "email": "sita@example.com",
    "mobile": "+919876543210",
    "loanType": "Home Loan",
    "amount": "7500000",
    "source": "Website Leads",
    "status": "New",
    "pipeline": [{ "status": "New", "date": "2025-12-24T10:00:00.000Z", "comment": "Submitted by website" }]
  }
}
```

### Consent & Privacy

Forms must include explicit consent text (checkbox) confirming the user agrees to be contacted and to the site's Privacy Policy. Capture this consent value in the lead metadata.

---

## Assets & Content Guidelines

- Logos: provide SVG (preferred) plus PNG variants (transparent and white). Use filenames like `logo.svg`, `logo-white.svg`.
- Hero images: 1600×900 (JPG/PNG), max 2MB.
- Team photos: 400×400 JPG/PNG.
- Icons: SVG preferred.
- Naming: lowercase, use hyphens (e.g., `hero-home.jpg`).

---

## SEO & Analytics

- Provide `og:image` (1200×630) and meta descriptions for main pages.
- Supply `G-` Google Analytics and GTM IDs in the environment if tracking is desired.
- Provide per-page meta titles & descriptions if available.

---

## Deployment

Recommended hosts: Hostinger Web Hosting (Shared / Cloud / Static), Vercel, Netlify.

### Hostinger Web Hosting (Manual Upload or Git Deploy)

1. Generate the production build and ready-to-upload zip bundle:
   ```bash
   cd aghaniya-user
   npm install
   npm run package:hostinger
   ```
2. **Manual File Manager Upload:** Open Hostinger hPanel -> **Files -> File Manager** -> `public_html/`, upload `aghaniya-user/hostinger-public_html.zip`, and extract its contents directly into `public_html/` (ensure `.htaccess`, `index.html`, `sitemap.xml`, `robots.txt`, and `assets/` are at the root of `public_html/`).
3. **Hostinger Git / Node Web App Deploy:** Set Root Directory to `aghaniya-user`, Build Command to `npm run build`, and Output Directory to `dist`.

- Ensure `VITE_` env vars are populated before building if linking out to hosted lead forms.

---

## Development Notes

- Configure `VITE_WEBSITE_LEAD_HREF`, `VITE_META_ADS_LEAD_HREF`, `VITE_CONTACT_HREF`, and `VITE_CAREERS_HREF` if linking out to hosted lead forms.
- Use `src/lib/leads.ts` to centralize lead transformations and validation for client forms.
- Use `src/components/ui` for buttons/inputs to maintain consistent styling.

---

## Troubleshooting

- Form errors: validate required fields and check `VITE_*_HREF` configuration if external form redirects are used.
- Broken images: check asset paths and ensure files are present in `public/assets` with matching lowercase casing.

---

## Contributing

- Follow TypeScript and Tailwind patterns used throughout the repo.
- Run `npm run dev` and check the UI across responsive breakpoints before creating PRs.

---

## License

Private — All rights reserved

---

*Last updated: 2025-12-24*
