# Component Inventory

## Layout System

| Component | File | Purpose |
|-----------|------|---------|
| `AppShell` | `components/layout/AppShell.tsx` | Root flex container, provides `bg-background text-foreground` |
| `TopBar` | `components/layout/TopBar.tsx` | Sticky header, field/supervisor variants, logo + user menu |
| `BottomNav` | `components/layout/BottomNav.tsx` | Mobile fixed bottom navigation for supervisor portal |
| `PageContainer` | `components/layout/PageContainer.tsx` | Max-width responsive wrapper, optional bottom nav padding |

## Brand

| Component | File | Purpose |
|-----------|------|---------|
| `CumminsLogo` | `components/brand/CumminsLogo.tsx` | SVG wordmark, `dark`/`light` variant, always includes `®` |

## Business Components

| Component | File | Shadcn Primitive | Key ARIA |
|-----------|------|------------------|---------|
| `ConfidenceMeter` | `components/ConfidenceMeter.tsx` | `Progress` | `role="progressbar"`, `aria-valuenow` |
| `RiskBadge` | `components/RiskBadge.tsx` | `Badge` | Icon + text (not color-only) |
| `StatusBadge` | `components/StatusBadge.tsx` | `Badge` | Dot indicator + label |
| `OfflineIndicator` | `components/OfflineIndicator.tsx` | `Alert` + `Button` | `role="status"`, `aria-live="polite"` |
| `SyncStatus` | `components/SyncStatus.tsx` | `Badge` | `aria-live="polite"` |
| `ThemeToggle` | `components/ThemeToggle.tsx` | `Button` ghost | `aria-label` toggles with state |
| `ErrorBoundary` | `components/ErrorBoundary.tsx` | `Card` + `Alert` | Sends beacon, try-again action |
| `Skeleton` variants | `components/Skeleton.tsx` | `Skeleton` | `aria-hidden="true"` |

## shadcn/ui Primitives

All installed in `components/ui/`:

`button` · `input` · `textarea` · `select` · `checkbox` · `label` · `card` · `badge` · `dialog` · `alert` · `tabs` · `separator` · `skeleton` · `toast` · `progress` · `sheet` · `table` · `dropdown-menu` · `collapsible` · `accordion` · `radio-group` · `scroll-area` · `avatar` · `tooltip` · `popover` · `breadcrumb` · `toggle` · `drawer` · `sonner` · `sidebar` · `chart` · `toggle-group`

## Pages

| Page | Route | Key components used |
|------|-------|---------------------|
| `Login` | `/login` | `Card`, `Input`, `Button`, `Label`, `CumminsLogo` |
| `FieldDashboard` | `/field` | `AppShell`, `TopBar`, `Card`, `Progress`, `StatusBadge`, `Badge` |
| `NewTicket` | `/field/new` | `AppShell`, `Textarea`, `Input`, `Select`, `Checkbox`, `Dialog`, `Card` |
| `TicketDetail` | `/field/ticket/:id` | `AppShell`, `Card`, `Alert`, `ConfidenceMeter`, `RiskBadge`, `StatusBadge` |
| `EscalationWait` | `/field/ticket/:id/wait` | `AppShell`, `Card`, `Alert`, `ConfidenceMeter`, `RiskBadge` |
| `SupervisorDashboard` | `/supervisor` | `AppShell`, `TopBar`, `BottomNav`, `Card`, `Progress`, `Alert`, `RiskBadge` |
| `EscalationQueue` | `/supervisor/escalations` | `AppShell`, `Collapsible`, `Card`, `Textarea`, `ConfidenceMeter` |
| `AuditLog` | `/supervisor/audit` | `AppShell`, `Card`, `Collapsible`, `Input`, `Select`, `Badge` |
| `LiveOpsTheater` | `/supervisor/live` | `AppShell`, `Card`, `Select`, `Badge`, `ScrollArea`, `StatusBadge` |
