# Evidence-based UX audit

Use the 25 principles alongside Nielsen's heuristics (https://www.nngroup.com/articles/ten-usability-heuristics/). This is a heuristic inspection, not user research. Identify user tasks, pages, viewport, theme, account/fixture state and inspection method. Record exact route/component and evidence (screenshot, source line, measured value or reproducible steps). Label inferred issues and unavailable states separately.

## Ten heuristic lenses
1. System status: show accurate progress, loading, save and completion state.
2. Match with real world: use familiar terminology and natural task sequence.
3. Control and freedom: provide predictable back, cancel, close and recovery when permitted.
4. Consistency and standards: reuse conventions, components and behavior.
5. Error prevention: validate input and prevent premature irreversible actions.
6. Recognition over recall: keep needed context and options visible.
7. Flexibility and efficiency: support efficient paths without confusing first-time users.
8. Minimalism: prioritize useful information; remove irrelevant distractions.
9. Error recovery: explain failures in plain language with actionable next steps.
10. Help: provide concise, contextual guidance for difficult tasks.

## Severity
- P0 Critical: task impossible, loss/corruption of answers or data, severe accessibility exclusion or security regression. Block release.
- P1 High: major task failure or serious barrier without a reasonable workaround. Fix before release or explicitly escalate.
- P2 Medium: significant friction with a workaround; prioritize based on reach and effort.
- P3 Low: minor polish or consistency improvement with limited task impact.

For each finding: ID | severity | route/component | evidence and reproduction | affected users/task | relevant principle/criterion | proposed change | acceptance test. Distinguish observed severity from estimated frequency. Group duplicates. Never claim all users are affected without evidence.

## Optional scoring (only when useful or requested)
Use the following project-defined rubric, not an official UX standard. Score each dimension 0–4: 0 unusable/failed; 1 major problems; 2 mixed; 3 meets inspected expectations with minor issues; 4 meets expectations in all inspected scenarios. Mark untested/irrelevant dimensions N/A and give evidence for each rated dimension.

| Dimension | Weight |
|---|---:|
| Task success and error prevention | 20 |
| Accessibility | 15 |
| Navigation and mental model | 10 |
| Visual hierarchy and cognitive load | 10 |
| Consistency and design system | 10 |
| Responsive layout and touch | 10 |
| Readability and content clarity | 10 |
| Feedback and interaction states | 5 |
| Measured performance | 5 |
| Recovery and completion | 5 |

Calculate weighted score = 100 × sum(weight × rating/4 for rated dimensions) / sum(rated weights). Report rated weight coverage out of 100 and round once at end. If no evidence exists, report no score. Do not score performance from appearance alone. Do not let a high aggregate override P0/P1 findings or untested critical flows. Use comparable scope/coverage for before/after scores. Example: if only two dimensions are rated, task success 3/4 (weight 20) and accessibility 2/4 (weight 15), score = 71.4/100, coverage 35%, not a full audit.
