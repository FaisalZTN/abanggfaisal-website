# Responsive design

- Inspect real content and existing breakpoints. Prefer fluid layouts, grid/flex, min/max constraints and content-driven breakpoints over device-specific assumptions.
- For reading, constrain line length but let small screens use available width. Collapse table-of-contents to accessible disclosure on narrow screens; preserve deep links and navigation.
- For CBT, keep question, choices and primary navigation reachable. Allow the question grid to collapse to an accessible drawer or panel if space is limited. Keep status/timer discoverable without covering content. Test sticky controls against keyboard focus and safe areas.
- Suggested viewport matrix: 320, 375/390, 768, 1024 and 1440 CSS px; include landscape and existing breakpoints where relevant. These are proposed checks, not universal required widths. Test actual content lengths, virtual keyboard and zoom where possible.
- Check horizontal overflow, touch spacing, clipping, image aspect ratio, modal scrolling, sticky headers/footers and navigation. Tables/code may use contained horizontal scrolling when necessary; avoid whole-page scrolling sideways.
- Prefer responsive images and stable dimensions. Use browser devtools/automation when available and label static checks separately.
