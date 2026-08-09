# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** LidValid
**Generated:** 2026-08-09 20:34:12
**Category:** Analytics Dashboard
**Design Dials:** Variance 5/10 (Balanced / Modern) | Motion 5/10 (Standard) | Density 8/10 (Dense / Dashboard)

> **Deviations from the generated defaults — these win.**
> The generator proposed a generic blue analytics palette (`#1E40AF`) and the
> Fira Code / Fira Sans pairing. Both were **rejected on purpose**:
>
> - **Colour:** LidValid already owns a teal brand carried over from the
>   pre-React Jinja2 UI. Swapping it for stock analytics blue would have thrown
>   away brand identity for no usability gain, so the teal was kept and only its
>   *contrast* was corrected (every light-mode status hue now clears 4.5:1).
> - **Typography:** Geist Variable + Geist Mono were already installed and fill
>   the same roles the generator wanted from Fira Sans + Fira Code (clean
>   technical sans, tabular mono for data columns). Adding a second family would
>   have meant two font stacks doing one job.
>
> Everything else below — the Data-Dense Dashboard style, the density-8 spacing
> scale, the 150-300ms motion band, the anti-patterns and the checklist — was
> applied as generated.
>
> **The tokens actually shipped live in `src/index.css`. That file is the source
> of truth; the tables below mirror it.**

---

## Global Rules

### Color Palette

Light mode (see `.dark` in `src/index.css` for the dark counterpart).

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#0e7569` | `--primary` |
| On Primary | `#ffffff` | `--primary-foreground` |
| Secondary | `#e2f0ee` | `--secondary` |
| Background | `#f4f5f4` | `--background` |
| Card / Popover | `#ffffff` | `--card`, `--popover` |
| Foreground | `#20272b` | `--foreground` |
| Muted foreground | `#5e6a71` | `--muted-foreground` |
| Muted / Accent | `#eceff0` | `--muted`, `--accent` |
| Border / Input | `#dde2e4` | `--border`, `--input` |
| Destructive | `#a64e47` | `--destructive` |
| Ring | `#0e7569` | `--ring` |

**Status scale** — each status has a foreground, a tint, and a border token, so a
pill can carry an edge instead of relying on fill alone:

| Status | Foreground | Tint | Border |
|--------|-----------|------|--------|
| pass | `#287853` | `#e3f2ea` | `#a9d6bf` |
| fail | `#906214` | `#f8eed7` | `#e0c489` |
| error | `#a64e47` | `#f9e7e5` | `#e5b5b0` |
| running | `#3d6ba8` | `#e5edf7` | `#b0c8e5` |
| off | `#616d73` | `#eceff0` | `#cdd4d7` |

**Colour notes:** the status foregrounds were darkened from their original values
(`#2e8a5f` / `#b07818` / `#b3554d` / `#3f6fae` / `#67737a`), which sat at
3.3–4.3:1 against their own tint — large-text AA only, while the pills render
11px semibold. Every foreground now clears 4.5:1 against its tint *and* against
both the page and card backgrounds, so the same token is safe as pill text and
as standalone coloured text. Dark mode was already ≥5.2:1 and is unchanged.

**Status is never conveyed by colour alone** — `StatusBadge` pairs each colour
with a Lucide icon (and an animated dot for `running`).

### Typography

- **Sans (headings + body):** `Geist Variable` — `--font-sans`, `--font-heading`
- **Mono (all data, IDs, table/column names, timestamps):** `Geist Mono Variable` — `--font-mono`
- **Mood:** dashboard, data, analytics, technical, precise

Both ship as local `@fontsource-variable` packages — no external font request.
Geist Mono carries tabular figures, which is why every numeric column in the app
is mono: proportional figures make a column of counts ragged and uncomparable.
`font-variant-numeric: tabular-nums` is applied globally to mono text.

### Spacing Variables

*Density: 8/10 — Dense / Dashboard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `2px` / `0.125rem` | Tight gaps |
| `--space-sm` | `4px` / `0.25rem` | Icon gaps, inline spacing |
| `--space-md` | `8px` / `0.5rem` | Standard padding |
| `--space-lg` | `12px` / `0.75rem` | Section padding |
| `--space-xl` | `16px` / `1rem` | Large gaps |
| `--space-2xl` | `24px` / `1.5rem` | Section margins |
| `--space-3xl` | `32px` / `2rem` | Hero padding |

### Shadow Depths

Three steps, matching the page → card → overlay plane hierarchy. Defined per
theme (the dark variants are deeper, since a light shadow is invisible on a dark
surface).

| Token | Utility | Usage |
|-------|---------|-------|
| `--shadow-card` | `.shadow-card` | Resting cards, panels, table containers |
| `--shadow-raised` | `.shadow-raised` | Hover lift, primary CTA, active tiles |
| `--shadow-overlay` | `.shadow-overlay` | Dialogs, dropdowns, tooltips, toasts |

### Motion Tokens

| Token | Value | Usage |
|-------|-------|-------|
| `--dur-fast` | `120ms` | Colour/opacity swaps |
| `--dur-base` | `200ms` | Standard hover/state transitions |
| `--dur-slow` | `320ms` | Entrance animations |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances |
| `--ease-in-out` | `cubic-bezier(0.4, 0, 0.2, 1)` | Continuous/looping |

Utilities: `.animate-rise`, `.animate-fade`, `.animate-pulse-dot`,
`.stagger-children` (CSS-only nth-child delays for KPI grids),
`.reveal-on-scroll` (scroll-linked, `@supports`-gated), `.sticky-head`.
All of it collapses under `prefers-reduced-motion: reduce`.

---

## Component Specs

Components are shadcn/ui (Radix + Tailwind v4) in `src/components/ui/`. Do not
hand-write the CSS the generator suggested — extend the existing primitives.

Shared app-level primitives, built for this design system:

| Component | File | Purpose |
|-----------|------|---------|
| `PageHeader` | `ui/page-header.tsx` | Title + description + badge + actions; one heading rhythm for every page |
| `StatCard` | `ui/stat-card.tsx` | KPI tile with tone (`pass`/`fail`/`error`/`running`), icon, optional whole-tile link |
| `EmptyState` | `ui/empty-state.tsx` | Icon + title + description + action, for empty tables and panels |
| `FieldError` | `ui/field-error.tsx` | The single form-error presentation — icon + `role="alert"`, pair with `aria-invalid`/`aria-describedby` |
| `StatusBadge` | `status-badge.tsx` | Status pill; colour + icon + ring, `size="sm"` for dense history strips |
| `ClickableTableRow` | `ui/table.tsx` | A `<tr>` that navigates, and is reachable by keyboard |
| `Pager` | `drilldown/pager.tsx` | Shared pagination for the row-level tabs |

Table conventions:

- Pass `containerClassName` to `<Table>` for borders, max-height, and scroll —
  **never** wrap `<Table>` in your own scrolling `div`. Two nested scroll
  containers break `position: sticky` on the header.
- `TableHead` is 11px uppercase muted; numeric cells are mono + `tabular-nums`
  and right-aligned.
- Empty tables render an `EmptyState` inside a `colSpan` cell with `p-0`.

---

## Style Guidelines

**Style:** Data-Dense Dashboard

**Keywords:** Multiple charts/widgets, data tables, KPI cards, minimal padding, grid layout, space-efficient, maximum data visibility

**Best For:** Business intelligence dashboards, financial analytics, enterprise reporting, operational dashboards, data warehousing

**Key Effects:** Hover tooltips, chart zoom on click, row highlighting on hover, smooth filter animations, data loading spinners

### Page Pattern

**Pattern Name:** Real-Time / Operations Landing

- **Conversion Strategy:** For ops/security/iot products. Demo or sandbox link. Trust signals.
- **CTA Placement:** Primary CTA in nav + After metrics
- **Section Order:** 1. Hero (product + live preview or status), 2. Key metrics/indicators, 3. How it works, 4. CTA (Start trial / Contact)

---

## Motion

**Stagger List** (Standard) — Trigger: load or scroll | Duration: 300-450ms | Easing: `back.out(1.4)`

```js
gsap.from('.grid-item', { opacity: 0, scale: 0.92, y: 16, duration: 0.4, stagger: { each: 0.06, from: 'start', grid: 'auto' }, ease: 'back.out(1.4)' });
```

**Framework notes:** grid: 'auto' lets GSAP infer rows/columns from a CSS grid layout for a natural wave stagger

- ✅ Combine with from: 'center' for a bento-grid layout to draw the eye inward first
- ❌ Don't use back.out on dense data tables; the overshoot reads as sloppy on informational UI
- ⚡ Group DOM writes; avoid interleaving layout reads (getBoundingClientRect) between staggered tweens

---

## Anti-Patterns (Do NOT Use)

- ❌ Ornate design
- ❌ No filtering

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
