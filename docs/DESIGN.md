# CloudVault: design decisions

This records why the interface looks and behaves the way it does, following the D.E.S.I.G.N. standard: strategy first, reasoned tokens, then an honest quality review.

## Strategy brief

| Area | Decision |
| --- | --- |
| Industry | Tech / SaaS: cloud file storage |
| Audience | Individuals and small teams who need to store and share files; reviewers of a portfolio project |
| Problem solved | Files scattered across devices, and sharing without control over who can do what |
| Primary goal | Registration on the landing page; fast, confident file management inside the app |
| Positioning | Dependable and secure rather than playful |
| Differentiator | Security rules are enforced on the server and explained plainly to the user |
| Primary call to action | "Create a free account" |
| Journey | Understand the offer (hero) > see what it does (features) > trust it (security) > see the effort (three steps) > register |
| Intended emotion | Trust and security: clear information, consistency, no artificial urgency |

Assumptions made because no client brief exists: the brand name, the audience above, and the "dark blue and white" direction from the project brief.

## Colour tokens

Each colour has a job and a reason. Contrast ratios are against the surface the colour is used on.

| Token | HEX | Used for | Reason | Contrast |
| --- | --- | --- | --- | --- |
| Primary | `#0B1F3A` | Sidebar, hero, headings | Deep navy signals stability and security, the expectation for a product that holds people's files | 16.5:1 on white |
| Secondary | `#1D4ED8` | Buttons, links, focus ring, progress | A clear action colour that stays in the blue family so the palette is controlled | 6.7:1 on white |
| Accent | `#38BDF8` | Active nav marker, icons on navy | Gives energy on dark surfaces only; never used for text on white | 7.7:1 on navy |
| Background | `#F5F7FB` | Page behind cards | A cool off-white separates cards without heavy borders | |
| Surface | `#FFFFFF` | Cards, forms, dialogs | | |
| Text primary | `#0F172A` | Body text | | 17.9:1 on white |
| Text secondary | `#475569` | Supporting text | Darkest grey that still reads as secondary | 7.6:1 on white |
| Border | `#E2E8F0` | Dividers, outlines | | |
| Success | `#15803D` | Confirmations | | 5.0:1 on white |
| Warning | `#B45309` | Storage nearly full | | 5.0:1 on white |
| Error | `#B91C1C` | Errors, destructive actions | | 6.5:1 on white |

File-type colours (sky, blue, violet, teal, amber, slate) appear only in icons and chart segments, always next to a text label, so meaning never depends on colour alone.

## Typography

One family, Inter, for headings and body. It is highly legible at small sizes in data-dense screens, and one family keeps the interface calm.

| Element | Size | Weight |
| --- | --- | --- |
| H1 landing hero | 36 / 48 / 56 px (mobile / tablet / desktop) | 800 |
| H1 app pages | 24 px | 700 |
| H2 landing sections | 30 / 36 px | 700 |
| H2 cards | 16 px | 600 |
| Body | 14 px in the app, 16 to 18 px on the landing page | 400 |
| Caption, table header | 12 px | 500 to 600 |
| Button | 14 to 16 px | 600 |

Sentence case throughout. Every page has exactly one H1.

## Layout, spacing and motion

| Token | Value |
| --- | --- |
| Content width | 1200 px maximum |
| Side padding | 16 px mobile, 24 px tablet, 32 px desktop |
| Spacing scale | 4, 8, 12, 16, 24, 32, 48, 64 px (Tailwind's scale) |
| Radius | 8 px controls, 12 px tiles and menus, 16 px cards and dialogs |
| Elevation | Two levels: `card` (resting) and `raised` (menus, dialogs, toasts) |
| Motion | 150 ms colour transitions on controls, 300 to 500 ms on progress indicators; all reduced to near zero when the user prefers reduced motion |

## Components

Reusable components live in `frontend/src/components`:

| Component | States covered |
| --- | --- |
| Button | primary, secondary, danger, ghost, light; sm, md, lg; loading, disabled |
| Input | label, hint, error (announced to screen readers), password show/hide |
| Modal, ConfirmDialog | focus moves in, Tab stays inside, Escape closes, focus returns |
| ActionMenu | closes on outside click and Escape |
| ItemList | columns on desktop, stacked details on mobile, no horizontal scrolling |
| Feedback | Badge, Alert, EmptyState, ErrorState with retry, ProgressBar, PageHeader |
| Toasts | announced with `aria-live` |

Every data screen has four designed states: loading, empty, error with retry, and loaded.

## Accessibility (target: WCAG 2.2 AA)

- Text contrast meets 4.5:1; the table above lists the ratios.
- All controls are reachable by keyboard and show a visible focus ring.
- Main controls are at least 40 px tall. Small secondary buttons are 36 px.
- Icons are decorative (`aria-hidden`) and paired with text or an `aria-label`.
- Charts repeat their figures as text.
- A "Skip to content" link is the first focusable element.
- `prefers-reduced-motion` is respected.

## Search structure

The landing page uses one descriptive H1, specific H2 headings, a unique title and meta description, and semantic landmarks. The app pages are behind login and are not meant to be indexed.

Limitation: this is a client-rendered single-page app, so the landing content appears after JavaScript runs. If search visibility matters, pre-render the landing page or serve it as static HTML.

## Quality review

Scored against the D.E.S.I.G.N. scorecard. This is a self-assessment of the code, made **before the interface was opened in a real browser**, so the visual criteria are scored conservatively.

| Criterion | Weight | Score (1 to 5) | Weighted |
| --- | --- | --- | --- |
| Brand identity and positioning | 15 | 4 | 12 |
| Visual hierarchy and composition | 15 | 4 | 12 |
| UX and customer journey | 20 | 4 | 16 |
| Typography and readability | 10 | 4 | 8 |
| Consistency and design system | 10 | 4 | 8 |
| Responsive and accessibility | 10 | 3 | 6 |
| SEO and content structure | 10 | 3 | 6 |
| Performance and functionality | 5 | 3 | 3 |
| Originality and creative quality | 5 | 3 | 3 |
| **Total** | **100** | | **74** |

**Result: 74, refinement required.** No critical failure is known, but approval (85 or more) needs evidence that does not exist yet.

What would raise the score:

1. **Browser test on phone, tablet and desktop** for overflow, menu placement and touch reach (Responsive and accessibility).
2. **Keyboard and screen reader pass** with a real assistive tool (Responsive and accessibility).
3. **Lighthouse run** for performance and accessibility, then fix what it reports (Performance).
4. **Pre-render the landing page** and add Organization structured data once real company details exist (SEO).
5. **A real logo and one distinctive visual idea** on the landing page; the current mark is a placeholder icon (Brand, Originality).

Content integrity: the landing page contains no testimonials, customer counts or invented claims. The hero preview is an illustration of the interface and is hidden from assistive technology.
