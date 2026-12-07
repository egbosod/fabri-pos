# Settings modal: styling reference

Source: `src/app/components/SettingsModal.tsx`. Styling is inline (`style={{}}`), except one `.sm-row` rule. Use this doc to rebuild the look in another prototype.

## 1. Scope

- The modal is a **prototyping tool**, not product UI. Its palette is dark, and it is scoped to its own subtree.
- The palette lives on the modal root as local CSS variables. Nothing outside the subtree changes.
- Its text is panel-only Norwegian or English (`panelLang`), separate from product language.

## 2. Local palette (set on the modal root)

| Variable | Value | Role |
|---|---|---|
| `--card` | `#1F1512` | Modal and section surfaces |
| `--background` | `#170F0D` | Body and footer, row cards |
| `--secondary` | `#382722` | Segmented control track, hover |
| `--secondary-foreground` | `#EDE3DE` | Keycaps |
| `--muted` | `#2C1F1A` | Toggle off track |
| `--muted-foreground` | `#C9B7AF` | Descriptions, inactive icons |
| `--foreground` | `#F5EFEC` | Titles, labels |
| `--border` | `#4A3830` | All dividers and outlines |
| `--primary` | `PROTOTYPE_PINK` (`#FF00FF`) | Single accent: toggle on, active option |
| `--primary-foreground` | `#140D0B` | Text on primary |

Import the pink from `utils/prototypeDescriptions.ts`. Don't hard-code it.

## 3. Shared tokens used

| Token | Used for |
|---|---|
| `--radius-card` | Modal and section cards |
| `--radius` | Row cards, footer buttons, close button |
| `--radius-sm` | Keycaps |
| `--text-xl` / `--text-lg` / `--text-base` / `--text-sm` | Title / section heading / row label / description |
| `--font-weight-normal` / `-medium` / `-semibold` | Body / keycap / headings and labels |

Font family is hard-coded to `'Montserrat', sans-serif` on every text node.

**Theme note:** These tokens come from the global stack (`default_theme.css`, `globals.css`, `wcag.css`, `brandsync.css`). Values change with the active theme. Do not hard-code px values for them.

## 4. Layout

| Part | Style |
|---|---|
| Overlay | `fixed`, `inset: 0`, `z-index: 100`, `rgba(0,0,0,0.5)`, centred, `padding: 16` |
| Modal | `width: 100%`, `max-width: 1040`, `max-height: calc(100vh - 2rem)`, `overflow: hidden`, flex column, `--card`, `--radius-card`, shadow `2px 2px 4px rgba(0,0,0,.3), 4px 12px 20px rgba(0,0,0,.45)` |
| Header | `padding: 16px 24px`, bottom border, flex space-between, draggable (`cursor: grab`), `flex-shrink: 0` |
| Body | Scrolls (`overflow-y: auto`, `flex: 1`, `min-height: 0`). `padding: 12`, `gap: 12`, `--background`. Grid: `repeat(auto-fit, minmax(min(100%, 400px), 1fr))`, `align-items: start` |
| Column | Flex column, `gap: 12`, `min-width: 0` |
| Section card | `--card`, 1px `--border`, `--radius-card`, `padding: 14`, column with `gap: 0` |
| Footer | `padding: 12px 24px`, top border, `--background`, flex space-between, `flex-shrink: 0` |

Two columns appear when each is at least 400px. Otherwise the body becomes one column.

## 5. Typography

| Role | Size | Weight | Colour | Line height |
|---|---|---|---|---|
| Modal title | `--text-xl` | semibold | `--foreground` | 1.5 |
| Section heading | `--text-lg` | semibold | `--foreground` | 1.5 |
| Row label | `--text-base` | semibold | `--foreground` | 1.5 |
| Description | `--text-sm` | normal | `--muted-foreground` | 1.5 (block) / 1.4 (under label) |
| Keycap | `--text-sm` | medium | `--secondary-foreground` | inherit |
| Footer button | `--text-sm` | semibold | `--foreground` | 1.75 |

Lists inside a section card: `flex column, gap: 8, marginTop: 10`.

## 6. Components

### Section card (`sectionCardStyle`)
A collapsible card. Its heading row is a button with an icon, a title, an optional master toggle, and a chevron (16px).

### Row card (`RowCard`, class `sm-row`)
- `--background`, 1px `--border`, `--radius`, `padding: 10px 14px`
- Flex, wrap, `justify: space-between`, `align: center`, `gap: 12`
- Keep the `.sm-row` `<style>` rule. It wraps the control under the text when the card is narrow: `.sm-row > :first-child { flex: 1 1 200px !important; min-width: 0; }`

### Toggle (`Toggle`)
- Track: 48 × 24, `border-radius: 999`, `padding: 4`, no border, `transition: background 0.2s`
- On: `--primary`. Off: `--muted`
- Knob: 16 × 16 circle, `--card`, shadow `0 1px 3px rgba(0,0,0,.15)`, `top: 4`, `left: 4` (off) or `28` (on), `transition: left 0.2s`

### Segmented control (option pills)
- Track: `--secondary`, `border-radius: 999`, `padding: 4` (language switch uses 2), `gap: 2`
- Option: `padding: 4px 12px`, `flex: 1` in the A/B/C/D/X group, `--text-sm` semibold, `border-radius: 999`, no border, `transition: all 0.15s`
- Active: background `--card`, text `--primary`, shadow `0 1px 3px rgba(255,0,255,0.3)`
- Inactive: transparent background, `--muted-foreground`

### Keycap (`Kbd`) and key row (`KbdRow`)
- Keycap: `padding: 2px 8px`, `--card`, 1px `--border`, `--radius-sm`, shadow `0 1px 2px rgba(0,0,0,.06)`, `white-space: nowrap`
- Row: label and description on the left (column, gap 2). Keys on the right (gap 4, `flex-shrink: 0`)
- Separator: `+` for chords, `/` for alternatives. Muted, `--text-sm`

### Footer button (`footerButtonStyle`)
`height: 40`, `padding: 6px 20px`, `--card`, 1px `--border`, `--radius`, `--text-sm` semibold, `--foreground`, `line-height: 1.75`. Hover: `--secondary`, leave: `--card`. Transition `background 0.1s`.

### Close button
`padding: 8`, `--radius`, muted icon (`X`, 20px), no border. Hover: `--secondary`.

## 7. States

| State | Treatment |
|---|---|
| Hover (buttons) | `background` → `--secondary` |
| Active option | `--card` background, `--primary` text, pink shadow |
| Toggle on/off | Track colour and knob position, animated |
| Disabled section | `opacity: 0.5` on the content (BrandSync block) |
| Dragging header | `cursor: grabbing` on the modal. Position is clamped so the header stays on screen |

## 8. Reuse checklist

1. Copy the local palette block (section 2) onto the new modal root.
2. Keep `Montserrat` and the `--text-*` / `--font-weight-*` / `--radius*` tokens.
3. Use the 400px `minmax` grid and `maxWidth: 1040`.
4. Build the parts in section 6 in this order: RowCard, Toggle, segmented control, footer button.
5. Keep the `.sm-row` style tag.
6. Put the modal in a `data-bs-exempt` wrapper if BrandSync is on, as in the source.

## 9. Known deviations (candidates to clean up)

- **Hard-coded pink shadows.** Several shadows use `rgba(255,0,255,…)` directly instead of a token derived from `--primary`. These will not follow a palette change.
- **Repeated inline blocks.** Section lists, `Montserrat` text styles, and the pink selected shadow each repeat 10+ times. Extract them into 3–4 constants (`textStyles.label`, `textStyles.desc`, `listStack`, `pillActive`) to simplify.
- **Inline styles only.** Reusing across prototypes means copying code. A small `settings-modal.css` with the same values as classes would make the look portable. Only do this if you want to share it.
- **Hover via JS handlers.** `onMouseEnter` / `onMouseLeave` set `background` directly. CSS `:hover` would do the same job with less code.

## 10. Source map

| Element | Line (approx.) |
|---|---|
| Local palette and modal shell | 721–760 |
| Header, language switch, close | 760–860 |
| Body grid and columns | 862–880 |
| Section card | 877–1360 |
| `KbdRow`, `Kbd`, `Divider`, `Toggle`, `RowCard`, `DescText`, section heading | 395–670 |
| `footerButtonStyle` | 263–276 |
| Footer | 1887–1918 |

Line numbers may drift as the file changes.
