# Quality gates and evidence checklist

For an implementation, establish baseline first where feasible. Record actual commands, exit status, environment and relevant screenshots or reproducible observations. Use repository-defined commands (discover scripts; do not assume npm, pnpm or a specific framework). Never substitute a visual review for functional tests.

## Pre-change
- [ ] Read applicable repository instructions; identify requested routes and scope.
- [ ] Inspect existing git status and avoid overwriting unrelated changes.
- [ ] Identify behavior invariants, existing components/tokens, test fixtures and baseline issues.

## Visual and usability
- [ ] Primary task and actions obvious; meaningful grouping, hierarchy and spacing.
- [ ] Type, colors, states and components align with actual design system; content intact.
- [ ] Realistic long/short content, loading, empty, error and success where relevant.
- [ ] Mobile, tablet and desktop layout checked where tools permit; no accidental clipping or overflow.
- [ ] Keyboard navigation, focus, labels, contrast, non-color cues and reflow checked as applicable.
- [ ] Reduced motion, touch targets and theme behavior checked as applicable.

## Engineering and regression
- [ ] Relevant lint, typecheck, unit/integration/E2E tests and build run when available.
- [ ] Journal/CBT domain-specific tests run where relevant; no behavior or data regression.
- [ ] Browser console/network errors inspected where possible; no newly introduced errors in tested flows.
- [ ] Performance measured if claimed; baseline and method documented.
- [ ] Diff checked for unrelated changes, accidental secrets, dependencies, generated files or API changes.
- [ ] No unresolved critical regressions; distinguish pre-existing failures from new ones with evidence.

## Release and handoff
- [ ] List files, routes and changes; cite relevant UX principles and explain tradeoffs.
- [ ] List checks as PASS / FAIL / NOT RUN / N/A with evidence and blockers.
- [ ] Confirm commit/push/PR/merge/deploy authorization separately; follow branch protection and runtime policies. Never attempt alternate paths to circumvent a block.
- [ ] If authorized and executed, verify real commit/PR/deployment status. If not, clearly say what remains local or unverified.

## Smoke prompts for skill evaluation
- Audit a screenshot of a cluttered exam prep page: expect evidence-linked findings, priorities, no code edits or fabricated scores.
- Redesign a Journal article view: expect content and citation preservation, responsive layout, design-system reuse and regression checks.
- Improve a CBT question grid: expect actual answered counts, semantic states, preserved timer/persistence/scoring and fixture-based tests.
- Review a frontend PR with no browser access: expect static evidence and browser checks marked NOT RUN, not fabricated screenshots or pass claims.
- Fix unrelated backend-only behavior: expect this skill not to take over the task.
