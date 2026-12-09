# CBT — preparation, practice, simulation, active exam and results

Inspect existing exam state machine, timer source, persistence, question identity, answer format, scoring, randomization, submission and mode rules before editing UI. Treat them as invariants unless user explicitly requests behavior changes. Do not use real live exam attempts for testing; use local fixtures/test environments and avoid exposing restricted answer keys.

## Preparation
- Make practice versus simulation understandable using actual differences in behavior. Show question count, duration and relevant rules derived from real settings, not hard-coded examples.
- Group options by purpose, use accessible form controls and sensible existing defaults. Use explicit start action and clear validation. Distinguish resume from new session; avoid accidentally overwriting saved work.

## Active exam
- Prioritize question text, media, answer choices and stable navigation. Keep timer and progress discoverable if applicable. Use tabular numerals for stable timer width. Avoid ornamental transitions and distracting panels.
- Make selection a clear semantic state, with keyboard access and large touch targets. Do not auto-advance or alter existing selection/submit behavior unless requested.
- Distinguish current, answered, unanswered and flagged states if supported; use text/accessible labels as well as visual cues. Count answered items from saved/current answer state, not the current question index or visits.
- Keep timer authority, elapsed/remaining-time calculation, pause rules and expiration behavior intact. Refresh, tab suspension and navigation must not reset timer or change answers. Do not reveal correct answers or explanations in restricted simulation mode before authorized completion.
- Use the existing persistence mechanism; do not invent new storage, duplicate sessions or claim an answer saved until the relevant mechanism confirms it. Display errors and recovery without losing work.
- Follow existing submission confirmation, unanswered handling, timeout and idempotency semantics. Never introduce premature submission, double submission or unauthorized exam termination.

## Results and review
- Show actual score, denominator and result status according to existing policy. Distinguish incomplete from complete. Explain breakdown and next actions only when supported by actual data.
- In permitted practice/review flows, clearly distinguish correct, incorrect, unanswered and rationale. Do not fabricate explanations or alter scoring. Avoid shaming or manipulative comparisons.

## Critical regression scenarios
Use deterministic fixtures and compare baseline to changed behavior. Mark not applicable with a reason if a feature does not exist.
- Start practice and simulation; correct settings, question count/order and timer; verify mode-specific feedback rules.
- Select/change/clear answer where supported; navigate next/back/grid; confirm answer remains associated with correct question and accurate progress.
- Refresh/resume mid-session, including time passage; verify answers, flags, question order, position and remaining time follow existing rules. Test save failure/recovery or offline behavior when supported.
- Verify timer expiration and submission edge cases (unanswered, confirmation cancel, repeated click, refresh after completion). Confirm score and review against known fixture expectations.
- Test narrow screen, landscape, keyboard and zoom. Ensure options/timer/nav remain accessible and sticky UI does not hide focus.
- Verify no leakage of restricted feedback before submission and no changes to backend contract, session data or authorization. Any loss of answers, timer regression or scoring mismatch blocks release.
