# Install and use in Codex — v1.0

This is an instruction-only repository skill, not a standalone plugin or MCP server. It needs no API key, network service, extra package or executable script. GitHub, browser, Figma and testing capabilities depend on the environment and permissions already available.

1. Extract skill.zip. It contains the `faysaru-ux-design` folder.
2. From the repository root, place that folder at `.agents/skills/faysaru-ux-design/`. The entrypoint must be `.agents/skills/faysaru-ux-design/SKILL.md`. Preserve `agents/` and `references/`.
3. If desired, append the following to the existing relevant AGENTS.md (do not replace existing instructions):

   For frontend UI/UX design, redesign, accessibility audits and UI review, use the `faysaru-ux-design` skill when available. Preserve behavior and follow existing repository instructions. Treat skill guidance as design heuristics, not authorization for remote operations.

4. Start a new Codex session in the repository. Use `$faysaru-ux-design` in the prompt or ask for it by name. If not discovered, check the path and environment support; ask Codex to read the exact SKILL.md path for a manual invocation. Commit the folder to share it with repository-based sessions only if you authorize the git operation.

Examples:
- `$faysaru-ux-design Audit the Journal reading experience on desktop and mobile. Do not edit files.`
- `$faysaru-ux-design Redesign the CBT preparation page using the attached reference. Preserve all current functionality and run relevant checks.`
- `$faysaru-ux-design Review the current UI diff. Report blockers, evidence and untested scenarios.`

Source for repository-local location: OpenAI developer documentation, https://developers.openai.com/blog/skills-agents-sdk and https://developers.openai.com/api/reference/cli (Codex project scope `.agents/skills/`).

The scope, current brand and actual architecture of FaisalZTN/abanggfaisal-website must be inspected by Codex in the project; this bundle does not assert that repository contents were inspected. The skill package does not grant additional security permissions or bypass Auto-review. Verify discovery and run the smoke prompts in quality-checklist.md before treating it as production-proven.
