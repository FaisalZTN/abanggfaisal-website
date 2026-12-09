# Journal — article and manuscript experience

Inspect existing routes, content schema, renderer, mode switching, navigation and reading controls. Apply only to features actually present or explicitly requested. Prefer chunking, proximity, cognitive load, flow, selective attention and familiar editorial conventions.

## Article mode
- Use a clear title and existing metadata (author/date/category where present), readable body column, semantic subheadings, meaningful paragraph spacing and appropriately sized figures/captions. Keep actions such as bookmark/share unobtrusive and discoverable if present.
- Avoid nested cards around ordinary prose. Keep links, citations and inline references identifiable. Preserve article content, media, equations and existing metadata.
- On narrow screens, allow content to reflow. Keep optional table of contents accessible and avoid sticky overlays covering text. Make long URLs, tables and code blocks safe for overflow.

## Manuscript mode
- Preserve scholarly structure and headings as supplied: abstract, introduction, methods, results, discussion and references where present. Never invent sections or medical facts.
- Maintain table/figure numbering, citation links, footnotes, scientific notation and reading order. Use accessible tables, captions, and contained scrolling for wide data.
- Make section navigation, active location and mode switching clear. Preserve the current article and meaningful reading position where supported; do not change existing deep-link semantics without scope.

## Regression scenarios
1. Open representative short and long articles in both modes; confirm all content is intact.
2. Switch mode, navigate sections, follow internal anchors and use browser back; confirm existing navigation behavior and state.
3. Check images, captions, lists, tables, citations, long headings and links with actual content. Verify desktop/mobile and keyboard use.
4. Test existing bookmark/share/search or reading preferences only if present; confirm refresh and persistence behavior match baseline.
5. Test loading, missing article, error and empty states where applicable. Verify theme and print/export if already supported and affected.
