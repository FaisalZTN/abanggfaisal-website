# Interactions, UX writing and performance

- Model each action's idle, pending, success, failure, retry and disabled states where relevant. Show truthful status; keep the current task and input intact during failures. Prevent accidental duplicate submissions without trapping users.
- Use labels that state the action and its outcome: e.g., "Mulai simulasi", "Simpan dan lanjutkan", "Kirim ujian" when behavior matches. Avoid ambiguous labels, blame, fake urgency or misleading success messages. Keep localization consistent.
- Use progressive disclosure, contextual help, undo for reversible actions, and meaningful confirmation for irreversible actions. Ensure back navigation and cancellation behave predictably.
- Acknowledge inputs rapidly (Doherty heuristic ~400 ms); measure actual latency and keep UI responsive while network work happens. Use loading indicators only where useful. Reserve dimensions to avoid layout jumps; avoid unneeded blocking assets and dependencies.
- When measurement tooling exists, track Core Web Vitals (LCP, INP, CLS) and compare against baseline; distinguish lab from field data. No unmeasured performance claims. See https://web.dev/vitals/.
- Keep animation short and functional, respect prefers-reduced-motion, and avoid animation that delays reading, answering or navigation. Do not animate layout in ways that move a target during interaction.
- Never persist sensitive data beyond existing policy or add telemetry without authorization. Use established data storage and network contracts.
