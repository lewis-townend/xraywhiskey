# WYRP Website Style Prompt

> **Purpose:** This document is the design and implementation reference for future WYRP pages and UI changes. Read it before creating or substantially changing a page. New work should look and behave like part of the existing website, not like a separate template.

## Design direction

Build a clear, accessible public-service-style website for **West Yorkshire Roleplay (WYRP)**.

The visual direction is inspired by the clarity, typography, spacing, navigation and practical components used by GOV.UK. It is **not** an official government website: do not use the GOV.UK crown, government logos, official government branding, or wording that implies WYRP is affiliated with the UK Government or a real police service.

Priorities, in order:

1. Clear hierarchy and easy-to-understand content.
2. Consistent spacing, sizing and alignment.
3. Strong contrast and accessible interaction states.
4. A restrained, professional appearance.
5. Subtle interaction feedback that helps visitors understand what is clickable.

Avoid decorative clutter, excessive gradients, glass effects, oversized rounded cards, unnecessary animation, and inconsistent one-off styling.

## Colour palette and typography

Use the established CSS variables in `src/index.css` wherever possible:

| Purpose | Colour / variable |
| --- | --- |
| Main text / dark header | `--ink: #0b0c0c` |
| Muted text | `--muted: #505a5f` |
| Borders | `--border: #b1b4b6` |
| Light neutral panels | `--panel: #f3f2f1` |
| Primary links / blue accents | `--link: #1d70b8` |
| Link hover | `--link-hover: #003078` |
| Primary action green | `--action: #00703c` |
| Action hover | `--action-hover: #005a30` |
| Keyboard focus | `--focus: #ffdd00` |

- Use Arial, Helvetica, sans-serif, consistent with the current site.
- Use near-black text on white or light neutral backgrounds.
- Use blue for links, section accents, active navigation indicators and informational emphasis.
- Use green for primary action buttons, especially actions such as submit, save, sign in or join.
- Use neutral grey for borders and secondary surfaces.
- Do not introduce a new colour palette for an individual page without a strong functional reason.
- Keep text readable. Body text is generally 17–19px; captions and supporting text can be smaller but should remain legible.
- Use bold, clear headings with a consistent hierarchy. Avoid very thin or low-contrast text.

## Layout and spacing

- Keep content aligned to the existing site containers: `--content-width` (960px) and `--wide-width` (1200px).
- Use `.wyrp-main`, `.wyrp-main--wide`, `.wyrp-section`, `.wyrp-grid` and existing layout patterns where suitable.
- Use consistent spacing increments. Prefer a small set of repeatable gaps and padding values rather than arbitrary values on every component.
- Standard panels generally use about 22px padding, a 1px neutral border and a 5px blue top border.
- Keep card content aligned consistently. Cards in the same grid should have similar padding and heading placement.
- Avoid horizontal overflow. Use `min-width: 0` on grid/flex children where text or tables could force overflow.
- At narrower widths, collapse multi-column layouts into one column or a sensible two-column layout. Keep controls usable and readable on mobile.
- Do not make every page artificially wide. Use the normal content width for forms and reading, and the wide width for dashboards, grids and tables when needed.

## Buttons and interactive controls

Buttons must look unmistakably clickable.

- Use the existing `.wyrp-button` for public-facing primary actions and `.wyrp-button--secondary` for secondary actions.
- Primary actions are green with white bold text and a clear lower border. Secondary actions are white with a blue border and blue text.
- Keep button labels concise and use consistent height, padding and alignment.
- When an icon accompanies text, place it **beside** the label, normally after it for directional arrows and external-link indicators, or before it for action/context icons.
- Use inline flex layout, centred alignment and a modest gap. Icons must not appear above or below their labels.
- Keep icon-and-label controls on one horizontal line. If a label is too long for a small screen, allow the button itself to become wider or let the overall button group wrap; do not stack the icon above the text.
- Avoid icon-only buttons unless the action is universally recognisable or an accessible label/tooltip is supplied.
- Use clear hover, active, disabled and keyboard-focus states. Do not rely on colour alone to communicate state.

### Hover motion

Use subtle, quick feedback consistently across buttons and clickable controls:

- On hover, lift the control by approximately 2px and add a soft shadow.
- Use smooth transitions around 140–160ms for transform, shadow and colour changes.
- On active/pressed state, return the control to its resting position and reduce the shadow, giving a light pressed effect.
- Keep the effect restrained: no bouncing, scaling dramatically, flashing, or long easing.
- Apply hover motion only to genuinely interactive controls, not ordinary text or decorative icons.
- Do not allow hover transforms to obscure neighbouring content or cause layout shifts.
- Respect `prefers-reduced-motion: reduce`; disable or minimise non-essential motion.

## Icons

- Use the existing `lucide-react` package and its consistent outline icon style.
- Use icons to clarify the meaning of an action or section, not as decoration.
- Keep icon sizing consistent (usually 16–20px for buttons/navigation and 24–28px for section headings).
- Align icons vertically with their text and keep a small consistent gap.
- Use `aria-hidden="true"` for decorative icons when the adjacent text already describes the action.
- Icon-only controls must have an accessible name, such as `aria-label`.
- Do not use emoji as substitutes for interface icons.

## Navigation and page structure

- Keep the shared WYRP header, navigation and footer consistent across public pages.
- Maintain clear page titles and, where useful, breadcrumbs.
- Use the established dark header with white text and a blue lower accent.
- The community join action in the navigation should remain visually prominent, green, and have its external-link icon beside the label.
- Keep navigation labels short and predictable.
- On mobile, use the existing responsive navigation pattern; ensure links remain easy to tap and do not overflow.
- Admin pages should use the established administration workspace layout and should not invent a separate navigation style.

## Cards, news and content

- Use white cards with neutral borders and restrained blue accents.
- News cards should have readable titles, clear descriptions, consistent image ratios and an obvious read/open link.
- Keep images responsive and use meaningful alt text when the image conveys information. Use empty alt text for purely decorative images.
- Avoid placing too much content in a card. Use a clear heading, short summary and an obvious action.
- Use lists for steps and related information. Numbered joining steps should have clear, consistently sized number markers.
- Use semantic HTML: headings in logical order, lists for lists, buttons for actions and anchors for navigation.

## Forms, tables and admin pages

- Labels must be visible and associated with their inputs. Do not rely on placeholders as labels.
- Use consistent input heights, dark borders, readable text and clear focus outlines.
- Show validation and status messages close to the relevant field or action.
- Tables should have clear headers, readable cell padding and horizontal scrolling on small screens rather than breaking the page layout.
- Admin pages should retain the established GOV.UK-inspired workspace: dark top bar with blue underline, neutral sidebar, clear active navigation state, green primary actions, square-cornered panels and consistent form/table styling.
- Keep primary green actions grouped together and separate icon-only utility actions into a distinct group where appropriate.
- Keep the sign-out action clearly identifiable and consistent with the existing admin sidebar treatment.

## Floating Back to top control

- The shared Back to top control belongs at the application shell level so it can appear on every page, not inside an individual page footer.
- Keep it fixed near the bottom-right of the viewport, above page content, with enough spacing from screen edges and mobile safe areas.
- Show it only after the visitor has scrolled a reasonable distance down the page.
- Use a dark high-contrast button with an upward arrow beside the text label.
- It should scroll smoothly to the top unless the visitor has requested reduced motion.
- Keep it compact and ensure it does not cover important controls or content on mobile.

## Accessibility and responsive behaviour

- Maintain strong text/background contrast.
- Provide a clearly visible keyboard focus style using the yellow focus colour.
- All actions must work with a keyboard; use native buttons and links appropriately.
- Provide accessible names for controls and meaningful alternative text for images.
- Do not communicate important information by colour alone.
- Support reduced-motion preferences.
- Test layouts at desktop, tablet and narrow mobile widths.
- Ensure tap targets are comfortably sized and controls do not overlap.
- Avoid fixed widths that cause clipping on small screens.

## Implementation rules for future changes

1. **Read the existing implementation first.** Inspect the relevant page, shared components and `src/index.css` before changing anything.
2. **Reuse before creating.** Prefer existing components, classes, CSS variables and layout patterns. Do not create a duplicate button, card or navigation style if an established one already works.
3. **Keep shared styling shared.** Put reusable site-wide rules in `src/index.css`; use a page-specific class only for genuinely page-specific needs.
4. **Do not keep appending conflicting overrides.** Find and update the original relevant rule where practical. Avoid broad selectors that unintentionally change unrelated elements.
5. **Do not break functionality.** Preserve existing routes, permissions, data fetching, form behaviour and API integration while changing presentation.
6. **Use the existing project stack.** The frontend uses React, TypeScript, Vite, Tailwind CSS 4 and lucide-react. Do not add a new UI framework for a simple page.
7. **Check imports and types.** Missing icon imports or invalid JSX can blank the application. Verify every newly used icon is imported.
8. **Keep mobile in mind from the start.** Do not treat responsive styling as an afterthought.
9. **Verify changes honestly.** Run the available build/type checks when possible and state clearly what was or was not tested. Never claim visual verification without actually checking the page.
10. **Keep the WYRP identity.** The result should feel like one coherent WYRP website, not an imitation of an official government service.

## Quick instruction to apply to a new page

Create the page as a natural extension of the existing WYRP website. Follow this document, reuse the established header/footer, typography, colour variables, spacing, panels, button styles, inline Lucide icons and subtle hover feedback. Make the page responsive and accessible, preserve all existing functionality, and ensure the shared floating Back to top control remains available across routes. Do not introduce a new visual language.
