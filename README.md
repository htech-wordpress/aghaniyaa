# AGHANIYA - Bank DSA Web Application

A modern, responsive customer-facing web application for a Bank Direct Selling Agent (DSA) platform built with React, TypeScript, Vite, and Shadcn UI.

> **Note**: This repository contains the standalone customer-facing application in the `aghaniya-user` directory.

## Features

- **Landing Page** with animated banner slider
- **Loan Categories**:
  - Home Loan
  - Personal Loan
  - Business Loan
  - Education Loan
  - Car Loan
  - Gold Loan
  - Loan against Property
- **Credit Cards** section with multiple card options
- **EMI Calculator** with interactive sliders
- **CIBIL Check** for credit score checking
- **About Us** page with company information
- **Contact Us** page with contact form
- **Our Team** page
- **Careers** page for job applications
- **Bank Partners** section showcasing partner institutions

## Tech Stack

- **React 19** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling
- **Shadcn UI** - Component library
- **React Router** - Navigation
- **Lucide React** - Icons
- **Hostinger Web Hosting** - Static Apache / LiteSpeed hosting (`.htaccess`)

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Optional: configure `aghaniya-user/.env` if linking forms out to hosted external URLs (`VITE_WEBSITE_LEAD_HREF`, `VITE_META_ADS_LEAD_HREF`, `VITE_CONTACT_HREF`, `VITE_CAREERS_HREF`).

3. Start the development server:
```bash
npm run dev
```

4. Build for production:
```bash
npm run build
```

5. Preview production build:
```bash
npm run preview
```

## Deployment to Hostinger

Build and package `aghaniya-user` for Hostinger `public_html/`:

```bash
cd aghaniya-user
npm run package:hostinger
```

Upload `aghaniya-user/hostinger-public_html.zip` into Hostinger `public_html/` and extract it.

### GitHub Actions Build

The repository includes `.github/workflows/deploy.yml`, which automatically builds and packages `hostinger-public_html.zip` on pushes to `main`.

### Manual Deployment

If you prefer to deploy manually:
```bash
# Build the project
npm run build

# The dist folder contains the production build
# Upload the contents to your hosting provider
```

## Project Structure

```
src/
├── components/
│   ├── ui/              # Shadcn UI components
│   ├── layout/          # Header and Footer
│   ├── BannerSlider.tsx # Banner carousel component
│   ├── LoanForm.tsx     # Reusable loan application form
│   ├── WhatsAppButton.tsx # WhatsApp contact button
│   └── ...
├── pages/
│   ├── Home.tsx         # Landing page
│   ├── About.tsx        # About Us page
│   ├── Contact.tsx      # Contact Us page
│   ├── Loans.tsx        # Loans listing page
│   ├── LoanDetail.tsx   # Individual loan detail page
│   ├── CreditCards.tsx  # Credit cards page
│   ├── EMICalculator.tsx # EMI calculator page
│   ├── CibilCheck.tsx   # CIBIL checker page
│   ├── OurTeam.tsx      # Team page
│   └── Careers.tsx      # Careers page
├── lib/
│   ├── brandLinks.ts    # External hosted form href & local fallback helpers
│   ├── branches.ts      # Static branch listings
│   ├── leads.ts         # Lead submission helpers
│   ├── stats.ts         # Static company metrics, addresses & loan products
│   └── utils.ts         # Utility functions
└── App.tsx              # Main app component with routing
```

## Pages

- `/` - Landing page with banners and loan categories
- `/about` - About Us page
- `/contact` - Contact Us page with form
- `/loans` - All loan types overview
- `/loans/:loanType` - Individual loan application form
- `/credit-cards` - Credit card listings and application
- `/emi-calculator` - EMI calculator tool
- `/cibil-check` - CIBIL score checker
- `/our-team` - Our team page
- `/careers` - Careers and job application page

## Loan Types

1. **Home Loan** - For purchasing or constructing your dream home
2. **Personal Loan** - Flexible personal financing
3. **Business Loan** - Business expansion and working capital
4. **Education Loan** - Higher education financing
5. **Car Loan** - New and used car financing
6. **Gold Loan** - Loans against gold
7. **Loan against Property** - High-value property-backed loans

## Bank Partners

The platform features partnerships with leading financial institutions including:
- Bajaj Finserv
- HDFC Bank
- ICICI Bank
- Axis Bank
- SBI
- Kotak Bank
- RBL Bank
- And many more...

## Features

- ✅ Responsive design for all screen sizes
- ✅ Modern UI with Shadcn components
- ✅ Interactive EMI calculator
- ✅ Form validation
- ✅ Animated banner slider
- ✅ Type-safe with TypeScript
- ✅ Fast development with Vite
- ✅ CIBIL score checker
- ✅ Lead capture (standalone fallback + optional external `href` links)
- ✅ SPA routing support (`.htaccess` & `404.html`)
- ✅ WhatsApp integration

## Project Directory

Run all commands inside the standalone `aghaniya-user` folder:

```bash
cd aghaniya-user
npm install
npm run dev
```

## License

This project is private and proprietary.

