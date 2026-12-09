# Design system and consistency

1. Inventory existing tokens, CSS variables, theme providers, component variants and UI patterns. Prefer the established system and use source locations as evidence.
2. Separate primitives (raw colors, spacing, type scale) from semantic aliases (surface, text, border, accent, danger, success, focus). Keep light/dark aliases consistent if both themes already exist.
3. Prefer reusable components for repeated interactions; do not abstract a single instance prematurely. Define variants by purpose (primary, secondary, destructive, quiet), not page name or arbitrary color.
4. Specify default, hover, active, focus-visible, disabled, loading, error and selected states as relevant. Maintain semantic HTML beneath the visuals.
5. Use a coherent spacing scale from the repository; if absent, propose a small scale (e.g. 4/8/12/16/24/32/48 CSS px) and document it as a proposal. Reuse alignment, radius and elevation tokens. Avoid arbitrary per-component values.
6. Keep native controls where they meet requirements. Custom controls require keyboard and screen-reader semantics and extra testing.
7. When improving existing UI, migrate only touched areas unless a broader change is authorized. Avoid global CSS overrides that can break unrelated screens. Check theme, typography, asset paths and shared layout after changes.
8. Record changed tokens and component variants with rationale; do not add a parallel design system when one exists.
