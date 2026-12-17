// PDF.js drawing coordinates are converted to the same top-left page space as text.
export async function readPdfPage(page, {OPS, Util}) {
  const viewport = page.getViewport({scale: 1});
  const [text, drawing] = await Promise.all([page.getTextContent(), page.getOperatorList()]);
  const lines = text.items.filter(item => 'str' in item).map(item => {
    const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
    return {x, y, width: item.width, text: item.str};
  });
  let matrix = viewport.transform;
  const stack = [];
  const horizontal = [], vertical = [], images = [];

  function bounds(left, bottom, right, top, transform = matrix) {
    const points = [[left,bottom], [left,top], [right,bottom], [right,top]]
      .map(point => { Util.applyTransform(point, transform); return point; });
    const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
    return {x: Math.min(...xs), y: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys)};
  }

  function addImage(box) {
    if (box.right - box.x < 12 || box.bottom - box.y < 12) return;
    const duplicate = images.some(other => ['x', 'y', 'right', 'bottom'].every(key => Math.abs(box[key] - other[key]) < 1));
    if (!duplicate) images.push({id: images.length + 1, page: page.pageNumber, ...box});
  }

  for (const [i, op] of drawing.fnArray.entries()) {
    const args = drawing.argsArray[i];
    switch (op) {
      case OPS.save:
      case OPS.paintFormXObjectBegin:
        stack.push(matrix);
        if (op === OPS.paintFormXObjectBegin && args[0]) matrix = Util.transform(matrix, args[0]);
        break;
      case OPS.restore:
      case OPS.paintFormXObjectEnd:
        matrix = stack.pop() ?? viewport.transform;
        break;
      case OPS.transform:
        matrix = Util.transform(matrix, args);
        break;
      case OPS.constructPath: {
        const [style, , rect] = args;
        if (!rect || style !== OPS.stroke) break;
        const box = bounds(...rect);
        if (box.right - box.x > viewport.width * .35 && box.bottom - box.y < 2) horizontal.push(box);
        if (box.bottom - box.y > 20 && box.right - box.x < 2) vertical.push(box);
        break;
      }
      case OPS.paintImageXObject:
      case OPS.paintInlineImageXObject:
      case OPS.paintImageMaskXObject:
        addImage(bounds(0, 0, 1, 1));
        break;
      case OPS.paintImageXObjectRepeat: {
        const [, sx, sy, positions] = args;
        for (let j = 0; j < positions.length; j += 2) {
          addImage(bounds(0, 0, 1, 1, Util.transform(matrix, [sx, 0, 0, sy, positions[j], positions[j + 1]])));
        }
        break;
      }
      case OPS.paintInlineImageXObjectGroup:
        for (const item of args[1]) addImage(bounds(0, 0, 1, 1, Util.transform(matrix, item.transform)));
        break;
    }
  }

  const sortedUnique = values => values.sort((a, b) => a - b).filter((value, i, arr) => !i || value - arr[i - 1] > 2);
  const widest = horizontal.reduce((longest, line) =>
    !longest || line.right - line.x > longest.right - longest.x ? line : longest, null);
  let columns = null;
  let rules = [];
  if (widest) {
    const borders = sortedUnique(vertical.map(line => line.x).filter(x => x >= widest.x - 2 && x <= widest.right + 2));
    if (borders.length === 4 && borders[1] - borders[0] < (borders[2] - borders[1]) / 2) {
      columns = borders;
      rules = sortedUnique(horizontal.filter(line => line.x <= borders[0] + 2 && line.right >= borders[3] - 2).map(line => line.y));
    }
  }
  return {number: page.pageNumber, columns, rules, lines,
    images: images.map(image => ({...image, id: `${page.pageNumber}-${image.id}`}))};
}
