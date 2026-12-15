# UI Architecture Audit — `aghaniya-admin`

> **Audit Date:** 2026-12-14  
> **Scope:** Complete frontend audit of `aghaniya-admin` (`src/`, `package.json`, Tailwind config, ESLint, TypeScript & Vite build).

---

## 1. Technology Stack & Baseline Health

| Tool / Package | Version | Notes |
| :--- | :--- | :--- |
| React / React DOM | `19.2.0` | React 19 strict hooks (`eslint-plugin-react-hooks` v7) |
| TypeScript | `~5.9.3` | `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `erasableSyntaxOnly: true` |
| Vite | `7.2.4` | Single 1,590.43 kB JS bundle (`dist/assets/index-*.js`); no route-level code splitting |
| Tailwind CSS | `3.4.1` | Configured via `tailwind.config.js` + `src/index.css` CSS HSL variables |
| Radix UI Primitives | Dialog, DropdownMenu, Label, Select, Slot, Tabs | `@radix-ui/react-dropdown-menu` is installed but unused; `Select` is installed but pages use raw `<select>` |
| Icons / Charts / Files | `lucide-react` `0.561.0`, `recharts` `3.6.0`, `xlsx` `0.18.5` | Used across dashboards and import/export |
| Firebase | `12.7.0` | Auth (Google OAuth popup), Realtime Database, Storage |

### Baseline Build & Lint Findings
- **`npm run build` (`tsc -b && vite build`):** Exited `0`, but emitted warnings:
  - Main JS chunk is **1,590.43 kB** (477.39 kB gzipped), exceeding Vite's 500 kB chunk warning.
  - Mixed static and dynamic imports for `firebase/auth`, `src/lib/firebase.ts`, and `src/lib/leads.ts`.
- **`npm run lint` (`eslint .`):** Failed with **64 problems (56 errors, 8 warnings)**:
  - `@typescript-eslint/no-explicit-any` across `AdminLayout`, `LeadDetailsDialog`, `LeadsPage`, `modules.ts`, `AgentContext`, `firebase.ts`, `leads.ts`, `AdminExportLeads`, `AdminLoans`, `AdminLogin`, `AdminSuperAdminSettings`, `AgentContactManager`, `AgentDashboard`, `AgentSelfLeads`, `AgentUserProfile`.
  - `react-refresh/only-export-components` in `button.tsx`, `AgentContext.tsx`, `ConfigContext.tsx`.
  - `@typescript-eslint/no-empty-object-type` in `input.tsx`, `textarea.tsx`.
  - `@typescript-eslint/no-unused-vars` in `LeadDetailsDialog.tsx`, `branches.ts`, `firebase.ts`.
  - `react-hooks/set-state-in-effect` in `AdminSettings.tsx`.
  - `no-prototype-builtins` in `AgentDashboard.tsx`.
  - `react-hooks/exhaustive-deps` warnings in `AdminPerformanceDashboard`, `AdminSuperAdminSettings`, `AdminUsers`, `AgentContactManager`, `AgentDashboard`, `AgentSelfLeads`.

---

## 2. Existing Component Inventory

### Core Shell & Providers
- `src/main.tsx` — Mounts React `StrictMode` root.
- `src/App.tsx` — Wraps app in `ConfigProvider`, `AgentProvider`, `BrowserRouter`; defines 21 routes and `DashboardHome`.
- `src/contexts/ConfigContext.tsx` — Loads `settings/company` from RTDB (`companyName`, `companyLogo`, `website`, etc.).
- `src/contexts/AgentContext.tsx` — Listens to `onAuthStateChanged`, resolves `isSuperAdmin`, `currentAgent` (from `agents` or `adminUsers`), and `accessibleModules`.
- `src/components/ProtectedRoute.tsx` — Enforces authentication and `requiredModule` checks.
- `src/components/admin/AdminLayout.tsx` — App header, 4-column grid sidebar + content area, role-branched menu, footer.

### UI Primitives (`src/components/ui/`)
- `button.tsx` — CVA-based button (`default`, `destructive`, `outline`, `secondary`, `ghost`, `link`).
- `card.tsx` — `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`.
- `dialog.tsx` — Radix Dialog wrapper (hardcoded `bg-white` and `gray-*` close button instead of semantic tokens).
- `input.tsx` — Basic styled `<input>`.
- `label.tsx` — Radix Label wrapper.
- `select.tsx` — Full Radix Select primitive suite (unused by most pages).
- `table.tsx` — Semantic table primitives (used only in `AdminLoans.tsx`).
- `tabs.tsx` — Radix Tabs primitives (used only in `AdminSuperAdminSettings.tsx`).
- `textarea.tsx` — Basic styled `<textarea>`.

### Business Components (`src/components/admin/`)
- `LeadsPage.tsx` (590 lines) — Combined lead subscription, filtering, sorting, pagination, add modal, CSV/Excel import, CSV export modal, and table.
- `LeadDetailsDialog.tsx` (518 lines) — 5-tab modal (`Update Status`, `Pipeline`, `Details`, `Documents`, `Edit`) + `StatusBadge`.

### Pages (`src/pages/`)
- **Auth:** `AdminLogin.tsx`
- **Dashboards:** `AdminDashboard.tsx`, `AgentDashboard.tsx`, `ManagerTeamDashboard.tsx`, `AdminPerformanceDashboard.tsx`, `AdminOverview.tsx` (unused legacy page)
- **Leads:** `AdminWebsiteLeads.tsx`, `AdminManualLeads.tsx`, `AdminContacts.tsx`, `AdminCareers.tsx`, `AdminCibilCheck.tsx`, `AgentSelfLeads.tsx`, `AdminExportLeads.tsx`, `AdminImportLeads.tsx`
- **Team & Users:** `AdminUsers.tsx`, `AdminAgents.tsx`, `AdminBranches.tsx`, `AgentUserProfile.tsx`, `AgentContactManager.tsx`
- **Configuration:** `AdminSuperAdminSettings.tsx`, `AdminSettings.tsx`, `AdminStats.tsx`, `AdminLoans.tsx`

---

## 3. Duplicated UI Implementations

1. **Modal / Dialog implementations:**
   - `LeadsPage.tsx` defines a custom inline `Dialog` component (lines 189–199) and inline `AddLeadDialog` instead of using `src/components/ui/dialog.tsx`.
   - `DialogContent` in `ui/dialog.tsx` hardcodes `bg-white` while `Card` uses `bg-card`, breaking dark mode parity.
2. **Tables:**
   - `LeadsPage.tsx`, `AdminUsers.tsx`, `AdminAgents.tsx`, `AgentSelfLeads.tsx`, `ManagerTeamDashboard.tsx`, `AdminPerformanceDashboard.tsx`, `AdminImportLeads.tsx` all build raw `<table>` markup with ad-hoc headers, padding, hover states, and pagination rather than a shared `DataTable`.
   - Only `AdminLoans.tsx` uses `ui/table.tsx`.
3. **Tabs:**
   - `LeadDetailsDialog.tsx` renders manual `<button>` tabs with `border-b-2 border-blue-500` instead of `ui/tabs.tsx`.
4. **Status Badges:**
   - `StatusBadge` is exported from `LeadDetailsDialog.tsx` (`New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Approved`, `Rejected`), while `LeadsPage.tsx` renders raw gray pills (`bg-gray-100 text-gray-800`), `AgentSelfLeads.tsx` implements its own `getStatusColor`, and `AdminUsers.tsx`, `AdminAgents.tsx`, `AdminBranches.tsx`, `AgentUserProfile.tsx` each inline active/inactive badge spans.
5. **Form Inputs & Selects:**
   - Almost every page (`AdminUsers`, `AdminAgents`, `AdminBranches`, `AdminSuperAdminSettings`, `AgentSelfLeads`, `LeadsPage`, `LeadDetailsDialog`, `AdminPerformanceDashboard`, `AdminExportLeads`, `AdminSettings`) uses raw `<input>`, `<textarea>`, and `<select>` with inconsistent Tailwind classes instead of `ui/input.tsx`, `ui/textarea.tsx`, `ui/select.tsx`, and shared `FormField`.
6. **Feedback & Confirmations:**
   - Pages use blocking browser `alert()` and `confirm()` dialogs everywhere instead of standardized non-blocking toast notifications and accessible `ConfirmationDialog`.
   - Loading spinners/messages vary wildly (`"Loading..."`, `Loader2`, `RefreshCw`, `animate-spin text-blue-500`, `text-primary`).
7. **SuperAdmin & Auth Checks:**
   - `AdminLayout.tsx`, `AdminSuperAdminSettings.tsx`, `AdminUsers.tsx`, and `AdminAgents.tsx` independently re-call `isSuperUser(auth.currentUser)` instead of reading `useAgent().isSuperAdmin`.

---

## 4. Design & Structural Inconsistencies

1. **Layout & Space Waste:**
   - `AdminLayout.tsx` wraps the entire shell in `container mx-auto py-2` with a `lg:grid-cols-4` layout (`lg:col-span-1` sidebar card + `lg:col-span-3` main area). On wide screens this constrains content, leaves large unused vertical card height, lacks a collapsible desktop sidebar, lacks mobile drawer navigation, and has no breadcrumbs or page header standardization.
2. **Color & Token Drift:**
   - `index.css` sets `--primary: 33 100% 50%` (bright orange `#ff8c00`), while pages hardcode `blue-600`, `blue-500`, `slate-50`, `gray-50`, `bg-white`, `border-gray-200`, breaking visual consistency and dark mode support.
   - `App.tsx` wraps routes in `bg-gray-50`, overriding `body` styling and blocking theme switching.
3. **Typography & Page Headers:**
   - Page headings vary between `text-2xl font-bold`, `text-3xl font-bold`, `text-3xl font-bold tracking-tight`, and inconsistent subtitle margins.
4. **Inconsistent Card Wrapping:**
   - `LeadsPage`, `AdminExportLeads`, `AdminImportLeads`, `AdminSettings` use raw `<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">` instead of `Card` + `PageContainer`.
5. **Verified Functional Bugs Found During Audit:**
   - **`AdminUsers.tsx` (line 361–369):** Status `<select>` only contains `<option value="inactive">Inactive</option>`, omitting `<option value="active">Active</option>`.
   - **`AdminExportLeads.tsx` (line 55) & `AdminImportLeads.tsx` (line 78) & `AdminOverview.tsx`:** Navigate to `/admin/leads` (and `/admin/leads/manual`), which do not exist in `App.tsx` and redirect to `/login`.
   - **`AdminPerformanceDashboard.tsx` (line 146) & `AgentDashboard.tsx` (lines 98, 102):** Read `lead.status` at the root of the RTDB record rather than `lead.data?.status || lead.status`, causing nested leads to always aggregate as `'new'`.
   - **`AdminLayout.tsx` Agent Menu:** Missing `/contact-manager` (`AgentContactManager`) link even though the route is registered and accessible to agents.
   - **`AdminLayout.tsx` Active Highlight:** `isActive` checks stale `/leads` path.

---

## 5. Recommended Shared Component Architecture

1. **Design Tokens (`src/styles/`):**
   - `tokens.css` — Color scales, neutral surfaces, semantic statuses, typography, spacing, radii, shadows, z-index, transitions.
   - `themes.css` — Semantic light & `.dark` CSS custom properties.
   - `globals.css` — Base resets, focus rings, reduced-motion support, scrollbar & print/responsive safeguards.
2. **UI Primitives (`src/components/ui/` + `index.ts`):**
   - `Button`, `IconButton`, `Input`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `Label`, `Badge`, `Avatar`, `Separator`, `Card`, `Tabs`, `Tooltip`, `Popover`, `DropdownMenu`, `Dialog`, `Drawer`, `AlertDialog`, `Table`, `Skeleton`, `Progress`, `Breadcrumb`, `Toast` (Sonner-style lightweight accessible toast provider).
3. **Business Shared Components (`src/components/shared/` + `index.ts`):**
   - `PageContainer`, `PageHeader`
   - `DataTable` (sorting, search/filter integration, pagination, page size, row selection, bulk actions, column visibility, loading/empty/error states, mobile card/responsive scroll strategy)
   - `SearchInput`, `FilterBar`
   - `MetricCard`, `StatusBadge`
   - `EmptyState`, `ErrorState`, `LoadingState`, `SkeletonLoader`, `LoadingOverlay`, `AccessDeniedState`, `NotFoundState`
   - `ConfirmationDialog`, `ToastProvider` / `useToast`
   - `FormField`, `FormSection`, `FormActions`, `FormError`, `FormDescription`, `FileUploader`, `DateField`
   - `ErrorBoundary`
4. **Hooks (`src/hooks/`):**
   - `useDebounce`, `useTheme`, `useMediaQuery`, `usePagination`, `useModalState`.
5. **Centralized Navigation (`src/config/navigation.ts` + `src/config/modules.ts`):**
   - Single source of truth for SuperAdmin, Admin (module-filtered), Manager, and Agent navigation groups, breadcrumbs, and route metadata.

---

## 6. Migration Plan

1. **Phase 2:** Author `src/styles/tokens.css`, `themes.css`, `globals.css`, update `tailwind.config.js`, `index.css`, and add `ThemeProvider` / `useTheme`.
2. **Phase 3:** Build & standardize all primitives in `src/components/ui/` with `index.ts` exports and clean TypeScript interfaces.
3. **Phase 4:** Build `src/components/shared/` business components and `src/hooks/`.
4. **Phase 5:** Redesign `AdminLayout` (collapsible desktop sidebar, mobile slide-out drawer, top bar with breadcrumbs, theme switcher, profile dropdown) and centralize navigation config.
5. **Phase 6–12:** Migrate all 21+ pages and dialogs incrementally, fixing all 5 verified bugs, eliminating `alert()`/`confirm()` in favor of `Toast` + `ConfirmationDialog`, removing `any` types, and enabling `React.lazy` code splitting in `App.tsx`.
6. **Phase 13–15:** Run `tsc -b`, `vite build`, `eslint .`, verify rendered pages/routes in browser if available, and complete `UI_DESIGN_SYSTEM.md`, `SHARED_COMPONENTS.md`, and `UI_MIGRATION_REPORT.md`.

---

## 7. Potential Compatibility Risks

- **Firebase RTDB Data Shapes:** Leads exist in both nested `{ category, timestamp, data: { ... } }` and legacy flat `{ name, phone, status, createdAt, ... }` structures (seen in `AgentSelfLeads` and `ManagerTeamDashboard`). All lead readers/dashboards must safely handle `raw.data?.status ?? raw.status`.
- **RBAC Consistency:** `AdminUsers` saves `modules: string[]` on `adminUsers` records; `ProtectedRoute` and `AdminLayout` must keep checking `isSuperAdmin`, `'*'`, and `accessibleModules` without altering RTDB paths.
- **No Unintended Backend Changes:** `database.rules.json` missing indexes (e.g., `assignedTo`, `managerId`, `createdAt`) must be noted as a separate backend maintenance item and not modified silently as part of frontend styling.
