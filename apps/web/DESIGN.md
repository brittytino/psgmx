# How the app looks and speaks

Students open this on a phone, between classes, often tired and worried about placements.
Every page should answer "what do I do now?" at a glance, and feel friendly.

## One look

Use the pieces in `components/kit.tsx`. Do not build your own card, button, badge or header.

| Piece | For |
| --- | --- |
| `PageHeader` | The top of every page: title, one short sentence, the main button as a child. It draws the hills and picks the mascot's pose from the address; pass `pose` to choose one |
| `Card`, `Stat`, `Badge`, `Tabs`, `Progress`, `SearchInput`, `Field`, `Toggle`, `Button`/`buttonClass`, `Modal`, `Notice` | Content |
| `EmptyState` | Nothing here yet: `title`, a sentence on what will appear, and an `action` if the person can do something |
| `Loading` | While data loads |
| `Mascot` | Celebrations and encouragement. At most one besides the header |

- Page layout: a fragment or `<div className="space-y-5 sm:space-y-6">` with the header first. No own max width, except `max-w-3xl` for reading and forms.
- Colours: `brand`, `brand-50…950`, `text-main`, `text-muted`, `border-border-light`, `bg-white`, `bg-page-bg`, plus emerald (good), amber (careful), red (wrong) for states. No hex values, blue or purple.
- Coloured text on a light surface is `brand-800`; plain `brand` is for fills and icons.
- Corners: `rounded-3xl` large surfaces, `rounded-2xl` cards, `rounded-xl` controls, `rounded-full` pills. No shadows, except on menus and dialogs that float.
- Type: headings `h1`–`h3` already have their font; set only a size. Body `text-sm` or `text-[15px]`. Nothing below `text-xs`. Weights `font-semibold` and `font-bold`.
- No labels in capitals, no small line above a title, no icon in front of a page title, no decorative badges.
- Do not show a row of zeros. Hide statistics until there is something to count.

## Phones first

- Works at 360 px without sideways scrolling. Touch targets are at least 44 px high (`min-h-11`).
- Lists become stacked rows, not tables that need zooming. Two small stats fit side by side.
- The main action is visible without scrolling.

## Words

- Short, plain English for people whose first language may not be English. Sentence case.
- Say what the person can do or will see, never how the software works. Not "server-graded evidence", "adaptive set", "integrity signal", "personalised recovery plan".
- Buttons name the result: "Send request", not "Submit". Use the same word everywhere: a *squad* is never a *team*.
- Errors say what happened and what to do next.
- Never invent numbers or show sample data as if it were real.
