# 25 Laws of UX — working reference

The following paraphrases correspond to the 25 entries in the supplied Laws of UX poster, attributed to Jon Yablonski's Laws of UX (https://lawsofux.com/). Implementation examples and caveats are additional engineering guidance, not quotations. Select principles by task and evidence; do not treat them as universal laws or compliance requirements.

| Principle | Apply in UI | Guardrail / verification |
|---|---|---|
| Aesthetic-Usability Effect | Establish polished hierarchy, consistent spacing and legible type. | Attractive styling can mask usability problems; test actual tasks. |
| Chunking | Group long content, settings and question sections into meaningful units. | Avoid arbitrary fragmentation; preserve relationships and reading order. |
| Doherty Threshold | Acknowledge inputs promptly; use useful pending feedback for slow work. | About 400 ms is a historical heuristic, not a hard SLA; measure interaction latency. |
| Cognitive Bias | Make choices transparent, balanced and understandable. | Avoid deceptive defaults, forced urgency and manipulated results. |
| Fitts's Law | Make important controls easy to reach and sufficiently large. | Check hit areas and spacing, especially mobile and keyboard alternatives. |
| Cognitive Load | Reduce unnecessary mental effort through clear labels and progressive disclosure. | Do not hide information essential to a decision. |
| Flow | Minimize interruptions during reading and exam work. | Preserve exit, help, accessibility and critical status information. |
| Goal-Gradient Effect | Show honest progress and remaining steps for multi-step activities. | No artificial urgency; answered count must reflect real answers, not visited questions. |
| Hick's Law | Prioritize meaningful choices and sensible defaults. | Do not remove important options just to reduce count; group related choices. |
| Jakob's Law | Use familiar navigation, controls, search and form behavior. | Familiarity varies by audience; validate unusual patterns. |
| Law of Common Region | Group related controls within a shared container. | Avoid turning every paragraph into a card. |
| Law of Proximity | Place labels, descriptions and their controls near one another. | Match visual grouping with semantic and keyboard reading order. |
| Law of Praegnanz (Prägnanz) | Use simple, recognizable forms and uncluttered composition. | Do not simplify away meaningful distinctions. |
| Law of Similarity | Use consistent visuals for equivalent actions and states. | Different actions must remain distinguishable through labels and semantics. |
| Law of Uniform Connectedness | Connect steps, relationships or navigation visually when meaningful. | Do not imply dependencies that do not exist; provide text equivalents. |
| Mental Model | Match behavior to users' expectations about reading, bookmarking, back and exams. | Verify assumptions; explicitly explain unexpected actions. |
| Miller's Law | Reduce reliance on working memory; keep relevant context visible. | 7 ± 2 is not a universal UI item limit; do not cap menus arbitrarily. |
| Occam's Razor | Prefer a simpler solution among equally effective alternatives. | Simplicity does not justify loss of function, safety or accessibility. |
| Paradox of the Active User | Make first use self-explanatory and offer contextual guidance. | Keep discoverable help for uncommon or high-consequence tasks. |
| Pareto Principle | Prioritize high-impact problems based on task frequency and severity. | 80/20 is a heuristic, not a measured distribution unless data supports it. |
| Postel's Law | Accept harmless variations in input and output predictable formats. | Validate strictly at trust boundaries; never weaken security or silently corrupt input. |
| Tesler's Law | Handle unavoidable complexity in the system where feasible. | Make consequential automation transparent; do not hide errors or permissions. |
| Peak-End Rule | Provide clear completion, feedback and recovery after difficult moments. | Optimize the entire experience, not only a polished ending. |
| Von Restorff Effect | Distinguish the main action or important warning from surrounding elements. | Do not make everything stand out; never rely only on color. |
| Selective Attention | Keep the task-relevant content prominent and reduce competing stimuli. | Do not conceal time, errors or essential controls. |

## Resolve competing principles
- Aesthetic simplicity versus comprehension: retain required labels, structure and visible focus even if the layout looks busier.
- Flow versus error prevention: avoid interruptions, except for irreversible actions or critical issues; use concise confirmation and recovery.
- Fewer choices versus control: surface the primary path, place advanced options behind accessible disclosure, keep functionality discoverable.
- Responsiveness versus correctness: acknowledge an action promptly without falsely claiming it succeeded.
- Progress versus fairness: show accurate state, avoid revealing answers during restricted exam modes.
