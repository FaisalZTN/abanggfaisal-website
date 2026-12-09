# Accessibility — WCAG 2.2 AA-oriented checks

Reference: https://www.w3.org/TR/WCAG22/ . These checks are a practical subset, not a conformance certification.

- Use semantic landmarks, headings, form labels, buttons and links; choose native controls first. Add accessible names to icon-only controls. Associate errors and instructions with fields. Use appropriate alt text; decorative images use empty alt where applicable.
- Ensure all actions work via keyboard without traps; preserve logical tab order and visible focus. Dialogs manage focus and restore it on close. Sticky bars must not fully obscure focused items (2.4.11). Prefer skip links for repeated navigation.
- Check 4.5:1 normal text / 3:1 large text contrast and applicable 3:1 non-text contrast. Do not convey meaning through color alone.
- Support reflow at 320 CSS px (exceptions for content inherently requiring 2D layout), 200% text resize, and WCAG text spacing override checks. Allow browser zoom. Ensure essential actions do not depend on hover, dragging or precise pointer use.
- WCAG 2.2 AA target size (2.5.8): 24×24 CSS px or applicable spacing/other exceptions; prefer generous 44×44 targets for key touch actions when practical (44×44 is the enhanced AAA criterion with exceptions, not the AA minimum).
- Announce important asynchronous status without stealing focus. Avoid announcing a CBT timer every second to screen readers. Respect reduced-motion preference. Avoid flashing and unnecessary autoplay.
- Preserve timing policy and accommodations; for timed flows evaluate WCAG 2.2 timing criteria and applicable essential-time exceptions rather than declaring all timers exempt. Do not change institutional exam policy without authorization.
- Use existing automated accessibility tooling if present; supplement with keyboard, zoom and manual checks. Report untested assistive technology and criteria honestly.
