# MoneyTrack UI

Tailwind 3, React 18 and TypeScript. Adapted from the **shadcn/ui New York v3
registry** and Radix primitives. The upstream MIT notice is in
`SHADCN-LICENSE.txt`. `components.json` configures aliases; avoid applying a
Tailwind 4 / React 19 template over this app.

Open **`/design-system`** to inspect every requested component in English/Burmese
and light/dark mode. This public reference page uses local example state, exposes
no account information and performs no financial writes. It needs no database.

## Files

| Group        | Imports from `@/components/ui`                                                  |
| ------------ | ------------------------------------------------------------------------------- |
| Controls     | Button, Input, Select, Textarea, Checkbox, RadioGroup/Radio, Switch, DatePicker |
| Surfaces     | Card, Modal, Drawer, Toast, Tooltip, Popover                                    |
| Data         | Table, Pagination, PagePagination, Badge, Avatar, Skeleton                      |
| Organization | Tabs, Accordion, Progress, EmptyState                                           |
| Support      | Label, Calendar, AnimatedButton, MotionPanel, useToast                          |

The compound components retain the familiar shadcn API: `SelectTrigger`,
`SelectContent`, `SelectItem`; `ModalContent`, `ModalTitle`, `ModalDescription`;
`CardHeader`, `CardContent`, etc. Import from individual files for a narrow dependency
graph, or use `index.ts`. Modal aliases Dialog. Drawer aliases the shadcn Sheet
presentation with `side="left|right|top|bottom"`; it is an accessible edge panel,
not a gesture-driven bottom sheet.

`app/layout.tsx` installs one UIProviders tree: next-themes, MotionConfig, tooltip
context and ToasterProvider. Do not mount a second theme/toast provider per page.
Existing settings toasts, confirmation dialogs, input/card style helpers and the
transaction date picker now use this foundation. Authentication forms and their
surfaces also use semantic tokens so the global dark theme stays readable. Older financial screens retain
their existing specialized layouts; legacy slate utilities map to zinc.

## Tokens and typography

- Semantic light/dark HSL tokens live in `app/globals.css`.
- `primary`/`income` use emerald; `expense`/`destructive` use rose.
- `background`, `card`, `muted`, `border`, `input`, `ring` use zinc neutrals.
- Use `bg-income text-income-foreground` for solid emphasis, or
  `bg-income-subtle text-income-text` for a quiet status surface; expense equivalents
  follow the same pattern. Include an explicit label/icon, not color alone.
- `font-sans` stacks locally hosted Inter Variable with Noto Sans Myanmar. Both
  families use next/font/local; builds and page loads do not request Google Fonts.
  Font licenses remain in `public/fonts`. Myanmar text has extra line height.
- Breakpoints are sm 640, md 768, lg 1024, with xl 1280 and 2xl 1536.

## Forms

```tsx
import { Button, Input, Label } from "@/components/ui";

<form onSubmit={save}>
  <Label htmlFor="amount">Amount / ပမာဏ</Label>
  <Input
    id="amount"
    inputMode="decimal"
    aria-invalid={!!error}
    aria-describedby={error ? "amount-error" : undefined}
  />
  {error && (
    <p id="amount-error" className="text-sm text-expense-text">
      {error}
    </p>
  )}
  <Button type="submit" loading={saving}>
    Save / သိမ်းရန်
  </Button>
</form>;
```

Button defaults to **type="button"**; specify submit explicitly. Variants are
default, income, expense, destructive, outline, secondary, ghost and link. Forwarded
refs support React Hook Form. Radix controls use `checked/onCheckedChange` or
`value/onValueChange`; connect those through RHF Controller rather than treating
them as native change events. Input/Textarea forward ordinary native props.
`asChild` supports links; disabled/loading links suppress activation and tab stops.

Give every control a visible Label or an explicit accessible name. Buttons, inputs
and select triggers are 44 px tall; compact checkbox/radio controls are 24 px and
should be paired with a clickable label in a min-h-11 row. Switch hit areas extend
to 44 px. Do not remove focus rings. Controls keep native disabled state and error
associations; color is supplemental feedback.

```tsx
<DatePicker
  id="date"
  label="Date / ရက်စွဲ"
  value={date}
  onChange={setDate}
  language="my"
  firstDayOfWeek={1}
  dateFormat="dd/MM/yyyy"
  min="1900-01-01"
  max={today}
/>
```

DatePicker uses ISO **calendar date strings**, not timestamps. The native date field
and React DayPicker popover share one controlled value. Calendar calculations use
UTC so selecting a date cannot shift it through a browser timezone. English and
Burmese labels/months/digits use Intl, week start is configurable, and min/max dates
disable unavailable days. Arrow keys move through days; Escape closes and restores
the calendar trigger. The date string can go directly to the transaction validator.

## Overlays and feedback

Always provide ModalTitle **and** ModalDescription, and DrawerTitle/Description.
Radix handles focus trapping, Escape, outside interaction and trigger restoration.
Controlled dialogs opened without a Radix trigger should supply onCloseAutoFocus
when the opener needs explicit restoration (the settings confirmation adapter does).
Destructive confirmations initially focus Cancel and prevent dismissal while busy.
Give PopoverContent a contextual aria-label or aria-labelledby; a bilingual generic
name is supplied when neither is set.

```tsx
const { toast, dismiss } = useToast();
const id = toast({ title: "Saved / သိမ်းပြီးပါပြီ။", variant: "success" });
// Optional: dismiss(id)
```

Toasts show up to three records and last 6.5 seconds by default. Radix pauses timers
while focused/hovered or the window loses focus, supports right swipe and viewport
keyboard access with F8, and announces user-action errors more urgently than ordinary
feedback. The close control is always visible and named. Important recovery/security
instructions should remain in page content rather than only in a timed toast.

Progress forwards value/max to the accessible progressbar, supports `tone` income,
expense or neutral, and accepts a descriptive `label`. Null/nonfinite values are
indeterminate. Values are visually/semantically clamped to the provided range; show
an explicit overspent amount/percentage alongside a budget bar when it exceeds 100%.
PagePagination is the controlled callback variant; Pagination exposes shadcn link
primitives for router navigation. Table has a keyboard-focusable horizontal scroll
region; supply a caption or aria-label and proper column headers.
AvatarImage requires an alt value: use an empty alt when an adjacent visible username
already identifies the image, or descriptive alt for a standalone image. Give a
fallback-only standalone Avatar a name (for example role="img" and aria-label).

MotionConfig respects the OS reduced-motion setting. Radix CSS transitions are
short (160–200 ms); AnimatedButton supplies subtle Framer Motion press feedback,
and MotionPanel supplies layout/exit transitions without hiding server-rendered
content before hydration. Reduced-motion CSS also disables skeleton/loading pulses.

## Checks

```powershell
npm test
npm run test:ui
npm run typecheck
npm run build
```

Canonical foreground/background token pairs are checked against WCAG AA 4.5:1;
input boundaries and focus rings against 3:1 in both themes. UI checks exercise
keyboard state, focus trap/restoration, Escape dismissal, labels, date selection,
progress semantics, pagination and toast dismissal. axe checks the playground's
structural/ARIA rules in JSDOM. JSDOM has no visual layout, so axe color checking is
disabled there and handled by the separate token tests. These checks do not certify
the entire app: real-browser zoom/reflow, touch, screen readers, forced colors,
font shaping and all consumer combinations still require manual accessibility QA.

Current verification: **107 unit/service/token tests + 13 DOM interaction/a11y checks**,
TypeScript and the Next.js production build. Vitest runs unit/service tests in Node;
the DOM checks run separately with JSDOM and normal React. See TESTING.md for database/E2E checks.

Sources:

- https://v3.shadcn.com/docs
- https://v3.shadcn.com/r/styles/new-york/button.json
- https://www.radix-ui.com/primitives/docs/overview/accessibility
- https://daypicker.dev/docs/accessibility
- https://motion.dev/docs/react-accessibility
