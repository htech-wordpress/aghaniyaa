# Shared Components Reference — `aghaniya-admin`

## 1. UI Primitives (`src/components/ui/`)

Exported centrally via [src/components/ui/index.ts](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-admin/src/components/ui/index.ts):

| Component | File | Notes |
| :--- | :--- | :--- |
| `Button` / `buttonVariants` | `button.tsx`, `button-variants.ts` | Variants (`default`, `destructive`, `outline`, `secondary`, `ghost`, `link`), sizes (`sm`, `default`, `lg`, `icon`), `loading` spinner, `asChild` Slot |
| `IconButton` | `icon-button.tsx` | Enforces `aria-label` for icon-only actions |
| `Input` / `Textarea` | `input.tsx`, `textarea.tsx` | Semantic border/ring tokens, `error` state, `leftIcon` / `rightElement` on `Input` |
| `NativeSelect` / `Select` | `native-select.tsx`, `select.tsx` | Standardized styled `<select>` + Radix Select suite |
| `Checkbox` / `Switch` / `RadioGroup` | `checkbox.tsx`, `switch.tsx`, `radio-group.tsx` | Accessible keyboard & ARIA controls (`indeterminate` support on `Checkbox`) |
| `Label` | `label.tsx` | Required asterisk (`required`) and `error` state |
| `Badge` / `badgeVariants` | `badge.tsx`, `badge-variants.ts` | Semantic variants (`success`, `warning`, `destructive`, `info`, `purple`, `indigo`, `neutral`) |
| `Avatar` | `avatar.tsx` | `sm`, `default`, `lg` sizes with fallback initials |
| `Separator` / `Skeleton` / `Progress` | `separator.tsx`, `skeleton.tsx`, `progress.tsx` | Layout dividers, loading placeholders, progress bars |
| `Card` / `Table` / `Tabs` / `Breadcrumb` | `card.tsx`, `table.tsx`, `tabs.tsx`, `breadcrumb.tsx` | Surface containers, data table primitives, Radix tabs, navigation breadcrumbs |
| `Dialog` / `Drawer` / `AlertDialog` | `dialog.tsx`, `drawer.tsx`, `alert-dialog.tsx` | Built on `@radix-ui/react-dialog`; `preventDismiss` support on critical submissions |
| `DropdownMenu` / `Popover` / `Tooltip` | `dropdown-menu.tsx`, `popover.tsx`, `tooltip.tsx` | Radix DropdownMenu + accessible click-outside/Escape Popover + hover/focus Tooltip |
| `ToastProvider` | `toast.tsx` | Accessible `aria-live="polite"` toast notifications via `useToast()` |

---

## 2. Business Shared Components (`src/components/shared/`)

Exported centrally via [src/components/shared/index.ts](file:///Users/ma-24/Downloads/new/aghaniyaa/aghaniya-admin/src/components/shared/index.ts):

| Component | Purpose |
| :--- | :--- |
| `PageContainer` | Standardized max-width (`lg`, `xl`, `2xl`, `full`) and vertical spacing |
| `PageHeader` | Breadcrumbs, page title, optional badge, subtitle, primary & secondary actions |
| `DataTable<T>` | Dynamic columns, sorting, pagination, page-size selector, row selection + bulk actions, column visibility toggle, loading skeletons, empty/error states, and `mobileCardRenderer` |
| `SearchInput` | Standardized search input with icon, clear button, and optional debounce (`useDebounce`) |
| `FilterBar` | Responsive filter bar with active filter chips and clear-all action |
| `MetricCard` | Summary KPI card with icon, tone, optional trend, loading skeleton, and clickable variant |
| `StatusBadge` | Centralized status pill mapping (`New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `In Progress`, `Approved`, `Rejected`, `Active`, `Inactive`) |
| `EmptyState`, `ErrorState`, `LoadingState`, `SkeletonLoader`, `LoadingOverlay`, `AccessDeniedState`, `NotFoundState` | Standardized feedback states across all routes |
| `ConfirmationDialog` | Accessible confirmation modal replacing browser `confirm()` |
| `FormField`, `FormSection`, `FormActions`, `FormError`, `FormDescription`, `FileUploader`, `DateField` | Consistent form structure, validation errors, and file upload dropzone |
| `ErrorBoundary` | Application-level React error boundary |

---

## 3. Reusable Hooks (`src/hooks/`)

- `useAgent` (`src/hooks/useAgent.ts`) — Access `AgentContext` (`currentAgent`, `isSuperAdmin`, `isAdmin`, `isManager`, `isAgent`, `accessibleModules`, `refreshAgent`).
- `useConfig` (`src/hooks/useConfig.ts`) — Access `ConfigContext` (`companySettings`, `loading`).
- `useTheme` (`src/hooks/useTheme.ts`) — Access `ThemeContext` (`theme`, `resolvedTheme`, `setTheme`, `toggleTheme`).
- `useToast` (`src/hooks/useToast.ts`) — Trigger `success`, `error`, `warning`, `info`, or custom toasts.
- `useDebounce` (`src/hooks/useDebounce.ts`) — Debounced state helper.
- `useMediaQuery` (`src/hooks/useMediaQuery.ts`) — Responsive media query hook.
- `usePagination` (`src/hooks/usePagination.ts`) — Client-side pagination state helper.
- `useModalState` (`src/hooks/useModalState.ts`) — Typed modal open/payload state helper.
