---
name: faysaru-ux-design
description: Design, audit, redesign, implement and review accessible, responsive website UI/UX using the 25 Laws of UX, usability heuristics, visual design standards and evidence-based frontend QA. Use for interface changes, design references or screenshots, design-system work, navigation, forms, dashboards, reading experiences, Journal article and manuscript modes, CBT preparation, practice, simulation, exam sessions and results, and UI pull-request reviews. Prefer existing project conventions and preserve functional behavior. Do not use for unrelated backend-only work or treat this skill as authorization to publish or deploy.
---
# Faysaru UX Design Intelligence v1.0

## Mission and constraints
Improve usability, clarity, accessibility and visual craft together. Use the 25 principles as diagnostic heuristics, not mandatory features or a scientific compliance score. Prefer observed user needs over stylistic trends. Preserve existing branding, behavior, content, routes, data contracts and security boundaries unless the user explicitly requests a change. Never infer repository write, merge, deployment or external service permissions from this skill.

## Choose the work mode
- **Audit:** inspect and report evidence, severity, recommended fixes and verification; do not edit unless requested.
- **Design:** produce a concrete layout/specification or prototype in the requested medium; distinguish proposals from implemented UI.
- **Implement:** inspect, plan, edit narrowly, test and review diff. Follow repository instructions and user scope.
- **Review:** evaluate actual changes, prioritize regressions and state missing evidence. Do not invent scores or screenshots.

## Workflow
1. Read repository `AGENTS.md` and applicable nested instructions. Locate actual application, routes, components, styles, tokens, tests, package scripts and current git status. Inspect existing patterns before proposing replacements. Do not overwrite unrelated work. For FaisalZTN/abanggfaisal-website, `faisal-site/` is a user-provided starting hint, not a verified current path.
2. Establish the user task, primary action, context (reading, studying, testing, navigation), constraints and scope. Treat provided design images as requirements where clear; identify conflicts with accessibility, content or behavior. Do not reproduce inaccessible styling blindly. Ask only for essential decisions; otherwise state reasonable assumptions.
3. Inspect the current rendered view if browser tooling is available; capture before state and relevant code locations. If unavailable, use static inspection and label runtime observations unverified. Read [laws-of-ux.md](references/laws-of-ux.md) and select the relevant principles; use [ux-audit.md](references/ux-audit.md) for evidence and severity.
4. Define hierarchy, layout, interactions, states, component reuse and responsive behavior before coding. Read the relevant references below. Keep the primary action obvious; use progressive disclosure rather than deleting needed functionality. Preserve project identity; do not impose a new palette, font, framework, dependency or site-wide redesign without reason and scope.
5. Implement with existing stack and shared components where appropriate. Use semantic HTML, accessible names, focus management, responsive layout, stable state and clear feedback. Cover loading, empty, error, disabled, success and interrupted states when relevant. Avoid decorative clutter, arbitrary gradients, excessive cards and animations that do not support the task.
6. Run project-defined checks and relevant interaction tests. When available, use existing browser automation for viewport checks and before/after screenshots. Follow [quality-checklist.md](references/quality-checklist.md). For Journal or CBT, run the relevant domain-specific regression scenarios. Do not claim tests ran or passed without actual results; do not install new dependencies solely to manufacture a pass.
7. Review git diff, scope, regressions, accessibility and residual risks. Report exact file/route references, commands and observed results. Separate verified, failed, not run and not applicable. Stop on blockers rather than bypassing protections. Commit, push, PR, merge and deploy only when separately authorized and permitted by runtime policy; respect branch protections and required checks. Verify deployment only if actually accessible and requested.

## Reference routing
Read only applicable supporting files, besides the core principles and QA when implementing:
- [laws-of-ux.md](references/laws-of-ux.md): all 25 principles and their application, limitations and tradeoffs.
- [design-system.md](references/design-system.md): tokens, shared components, consistency and migration.
- [visual-hierarchy.md](references/visual-hierarchy.md): layout, grouping and scan paths.
- [typography.md](references/typography.md): reading, responsive text and academic content.
- [color-system.md](references/color-system.md): semantic colors, contrast, dark themes.
- [accessibility.md](references/accessibility.md): WCAG 2.2 AA targets, keyboard and assistive tech.
- [responsive-design.md](references/responsive-design.md): layout and viewport testing.
- [interaction-design.md](references/interaction-design.md): states, UX writing, motion and performance.
- [ux-audit.md](references/ux-audit.md): Nielsen heuristics, evidence and optional scoring.
- [journal-guidelines.md](references/journal-guidelines.md): article and manuscript flows.
- [cbt-guidelines.md](references/cbt-guidelines.md): preparation, active exam, practice and results.
- [quality-checklist.md](references/quality-checklist.md): release evidence and regression checks.
- [installation.md](references/installation.md): repository installation, invocation and smoke-test examples.

## Deliverable contract
For audit/review: state scope and inspected surfaces, then findings ordered by severity with location, evidence, user impact, principle, proposed fix and verification. Include unknowns. For design: present layout and state specifications, rationale, accessibility and responsive decisions. For implementation: summarize changes, files, tests and results, remaining limitations, and git/deployment status only if observed. Use the user's language. Keep reports proportionate to the request. Never claim WCAG conformance or user-study results from heuristic review alone.
