const numberOnly = /^(\d{1,4})[.)]?$/;
const numberedLine = /^(\d{1,4})[.)]\s*(.*)$/;
const optionLine = /^([a-e])[.)]\s*/i;
const answerLine = /^(?:jawaban|kunci(?:\s+jawaban)?)\s*[:=–-]?\s*(.*)$/i;
const letterKey = /^([a-e])(?:[.)=:]\s*|\s+|$)(.*)$/i;
const placeholder = /^(?:lupa|tidak ingat|[?….-]+)$/i;
const keyText = text => text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').replace(/[.\s]+$/, '');

export function questionProblems(q) {
  const problems = [];
  if (!q.question.trim()) problems.push('Teks soal kosong.');
  if (q.options.length < 2 || q.options.length > 5 || q.options.some(value => !value.trim())) {
    problems.push('Isi 2–5 opsi berurutan tanpa opsi kosong.');
  }
  if (q.options.some(value => placeholder.test(value.trim()))) problems.push('Ada opsi pengganti seperti “Lupa”.');
  const options = q.options.map(keyText).filter(Boolean);
  if (new Set(options).size !== options.length) problems.push('Ada opsi yang sama.');
  if (!Number.isInteger(q.correct) || !q.options[q.correct]?.trim()) problems.push('Kunci belum valid.');
  return problems;
}

function runStarts(lines, separateQuestions = false) {
  const starts = [0];
  let lastOption = -1;
  let afterOption = -1;
  let significantGap = -1;
  let recentStem = -1;
  for (const [i, line] of lines.entries()) {
    const option = optionLine.exec(line.text);
    if (!option) {
      if (lastOption >= 1) {
        if (afterOption === -1) afterOption = i;
        if (line.y - lines[i - 1].y > 20) significantGap = i;
        if (/\?\s*$/.test(line.text)) recentStem = afterOption;
      }
      continue;
    }
    const index = option[1].toLowerCase().charCodeAt(0) - 97;
    if (index === 0 && lastOption >= 1 && afterOption !== -1) {
      starts.push(significantGap >= 0 ? significantGap : recentStem >= 0 || separateQuestions ? afterOption : i);
    }
    lastOption = index;
    afterOption = significantGap = recentStem = -1;
  }
  return starts;
}

function answerFor(lines, options) {
  const evidence = lines.map(line => line.text);
  const matches = text => {
    const target = keyText(text);
    return target ? options.flatMap((option, i) => keyText(option) === target ? [i] : []) : [];
  };
  let correct = null;
  const issues = [];
  const used = new Set();
  let answerHeading = false;
  for (let i = 0; i < evidence.length; i++) {
    const marker = answerLine.exec(evidence[i]);
    if (marker && /^(?:yang\s+)?(?:benar|tepat)?\s*[:=]?$/.test(marker[1].toLowerCase())) {
      answerHeading = true;
      used.add(i);
      continue;
    }
    if (!marker && !answerHeading && i > 0) continue;
    answerHeading = false;
    const text = (marker ? marker[1] : evidence[i]).trim();
    const letter = letterKey.exec(text);
    let matched = matches(text);
    for (let end = i + 1; !letter && matched.length === 0 && end < Math.min(i + 5, evidence.length); end++) {
      if (answerLine.test(evidence[end])) break;
      matched = matches([text, ...evidence.slice(i + 1, end + 1)].join(' '));
      if (matched.length === 1) {
        for (let part = i + 1; part <= end; part++) used.add(part);
      }
    }
    let index = matched.length === 1 ? matched[0] : null;
    if (letter) {
      index = letter[1].toLowerCase().charCodeAt(0) - 97;
      const tail = matches(letter[2].trim());
      if (tail.length === 1 && tail[0] !== index) {
        issues.push('Huruf kunci bertentangan dengan teks opsi di bukti jawaban.');
        continue;
      }
      if (!options[index]) {
        issues.push('Huruf kunci menunjuk ke opsi yang kosong atau tidak tersedia.');
        continue;
      }
    }
    if (index === null) continue;
    if (correct !== null && index !== correct) issues.push('Ada lebih dari satu kunci di bukti jawaban.');
    correct = index;
    if (!letter || !letter[2] || matches(letter[2].trim()).includes(index)) used.add(i);
    else if (marker) evidence[i] = letter[2].trim();
  }
  if (issues.length) correct = null;
  return { correct, issues, explanation: evidence.filter((_, i) => !used.has(i)).join('\n') };
}

function groupLines(lines, left, right) {
  const ordered = lines.filter(line => line.x >= left - 1 && line.x < right - 1)
    .sort((a, b) => a.y - b.y);
  const rows = [];
  for (const line of ordered) {
    const row = rows.at(-1);
    if (row && line.y - row[0].y < 2.6) row.push(line);
    else rows.push([line]);
  }
  return rows.map(row => {
    row.sort((a, b) => a.x - b.x);
    let text = '';
    let end = 0;
    for (const part of row) {
      if (text && !/\s$/.test(text) && part.x - end > 1.1) text += ' ';
      text += part.text;
      end = part.x + (part.width ?? 0);
    }
    return {y: row[0].y, text: text.replace(/[\u200b\ufeff]/g, '').trim()};
  }).filter(line => line.text);
}

export function parsePages(pages) {
  const entries = [];
  const images = [];
  let lastNumber = 0;
  let previousTable = false;
  let notes = false;
  let scanGap = false;
  for (const page of pages) {
    const all = groupLines(page.lines, -Infinity, Infinity);
    if (!all.length) scanGap = true;
    const cols = page.columns;
    if (cols) {
      const [left, stem, proof, right] = cols;
      const numbers = groupLines(page.lines, left, stem);
      const stems = groupLines(page.lines, stem, proof);
      const evidence = groupLines(page.lines, proof, right);
      const rules = page.rules.length >= 2 ? page.rules : [-Infinity, ...numbers.slice(1).map(line => line.y - 4), Infinity];
      for (let r = 1; r < rules.length; r++) {
        const top = rules[r - 1], bottom = rules[r];
        const inside = line => line.y >= top && line.y < bottom;
        const ids = numbers.filter(inside).filter(line => numberOnly.test(line.text));
        const lines = stems.filter(inside);
        const proofs = evidence.filter(inside);
        if (lines.some(line => /soal\s+dan\s+pilihan\s+ganda/i.test(line.text)) &&
            proofs.some(line => /bukti\s+jawaban/i.test(line.text))) continue;
        if (!lines.length && !ids.length && !proofs.length) continue;
        const number = ids[0]?.text.match(numberOnly)[1] || '';
        const reordered = number && Number(number) <= lastNumber;
        if (number === '1' && lastNumber > 2 && r === 1) notes = true;
        if (number) lastNumber = Number(number);
        const previous = entries.at(-1);
        const starts = runStarts(lines);
        const previousHasText = previous?.lines.length && !previous.notes;
        const firstOption = optionLine.exec(lines[0]?.text ?? '');
        const priorOption = previous?.lines.findLast(line => optionLine.test(line.text));
        const upcomingOption = lines.find(line => optionLine.test(line.text));
        const label = line => optionLine.exec(line?.text ?? '')?.[1].toLowerCase();
        const continuation = !number && r === 1 && previousTable && previousHasText && !notes && !scanGap &&
          (firstOption ? label(lines[0]) !== 'a' :
            (label(upcomingOption) && label(upcomingOption) !== 'a') ||
              !/^[\p{Lu}]/u.test(lines[0]?.text ?? '') ||
              (!priorOption && upcomingOption && lines[0].y < top + 22));
        let entryTop = top;
        let proofStart = 0;
        for (const [index, start] of starts.entries()) {
          const next = starts[index + 1];
          let proofEnd = proofs.length;
          let entryBottom = bottom;
          if (next !== undefined) {
            entryBottom = (lines[next - 1].y + lines[next].y) / 2;
            const lastOption = lines.slice(start, next).findLast(line => optionLine.test(line.text));
            const lower = lastOption ? lastOption.y - 5 : entryBottom;
            const marker = proofs.findIndex((line, i) => i > proofStart && line.y >= lower &&
              line.y <= lines[next].y + 14 && answerLine.test(line.text));
            proofEnd = marker < 0 ? proofs.findIndex(line => line.y >= entryBottom) : marker;
            if (proofEnd < 0) proofEnd = proofs.length;
            proofEnd = Math.max(proofStart, proofEnd);
          }
          const segment = {page: page.number, top: entryTop, bottom: entryBottom, cols};
          const chunk = lines.slice(start, next);
          const answers = proofs.slice(proofStart, proofEnd);
          if (index === 0 && continuation) {
            previous.lines.push(...chunk);
            previous.evidence.push(...answers);
            previous.segments.push(segment);
          } else {
            entries.push({number: index === 0 ? number : '', lines: chunk, evidence: answers, notes,
              segments: [segment], issues: [
                ...(ids.length > 1 ? ['Ada beberapa nomor dalam satu baris tabel.'] : []),
                ...(index === 0 && reordered && !notes ? ['Nomor sumber berulang atau tidak berurutan.'] : []),
              ]});
          }
          entryTop = entryBottom;
          proofStart = proofEnd;
        }
      }
    } else if (all.length) {
      const numbered = all.map((line, i) => numberedLine.test(line.text) ? i : -1).filter(i => i >= 0);
      if (lastNumber && (!numbered.length || Number(numberedLine.exec(all[numbered[0]].text)[1]) <= lastNumber)) notes = true;
      if (!numbered.length && all.some(line => optionLine.test(line.text))) numbered.push(0);
      for (const [i, start] of numbered.entries()) {
        const next = numbered[i + 1];
        const lines = all.slice(start, next);
        const match = numberedLine.exec(lines[0].text);
        if (match) lines[0] = {...lines[0], text: match[2]};
        const starts = runStarts(lines, notes);
        for (const [index, offset] of starts.entries()) {
          const end = starts[index + 1];
          const chunk = lines.slice(offset, end);
          const evidenceStart = chunk.findIndex((line, pos) => pos > 0 && answerLine.test(line.text));
          entries.push({number: index === 0 ? match?.[1] ?? '' : '',
            lines: evidenceStart < 0 ? chunk : chunk.slice(0, evidenceStart),
            evidence: evidenceStart < 0 ? [] : chunk.slice(evidenceStart), notes,
            segments: [{page: page.number, top: lines[offset].y - 8,
              bottom: (lines[end]?.y ?? all[next]?.y ?? Infinity) - 8, cols: null}], issues: []});
        }
      }
    }
    if (all.length) scanGap = false;
    previousTable = Boolean(cols);
    images.push(...page.images);
  }

  const questions = entries.map((entry, id) => {
    const stem = [];
    const options = [];
    let option = -1;
    const issues = [...entry.issues];
    for (const line of entry.lines) {
      const match = optionLine.exec(line.text);
      if (match) {
        const index = match[1].toLowerCase().charCodeAt(0) - 97;
        if (index <= option) issues.push('Label opsi berulang atau urutannya berbeda dari sumber.');
        option = index;
        const text = line.text.slice(match[0].length);
        options[index] = [options[index], text].filter(Boolean).join('\n');
      } else if (option === -1) stem.push(line.text);
      else options[option] = [options[option], line.text].filter(Boolean).join(' ');
    }
    const values = Array.from(options, text => text ?? '');
    const answer = answerFor(entry.evidence, values);
    issues.push(...answer.issues);
    if (!entry.number) issues.push('Nomor soal kosong di sumber.');
    if (entry.notes) issues.push('Catatan akhir atau penomoran yang dimulai ulang.');
    const q = {id: id + 1, number: entry.number, pages: [...new Set(entry.segments.map(segment => segment.page))],
      question: stem.join(' ').trim(), options: values, correct: answer.correct, explanation: answer.explanation,
      included: !entry.notes, image: null, issues};
    q.issues = [...new Set(issues)];
    return q;
  });

  for (const image of images) {
    const nearby = entries.flatMap((entry, i) => entry.segments
      .filter(segment => segment.page === image.page && image.y < segment.bottom && image.bottom > segment.top)
      .map(segment => ({segment, q: questions[i]})));
    const {segment, q} = nearby[0] ?? {};
    const inStem = segment?.cols && image.x >= segment.cols[1] - 1 && image.right <= segment.cols[2] + 1;
    image.suggested = q?.id ?? null;
    image.kind = segment?.cols && image.x >= segment.cols[2] - 1 ? 'evidence' : 'review';
    if (nearby.length === 1 && inStem && q.question && !q.image &&
        image.y >= segment.top - 1 && image.bottom <= segment.bottom + 1) {
      q.image = image.id;
      image.kind = 'question';
    } else if (image.kind !== 'evidence') {
      for (const {q: candidate} of nearby) {
        if (!candidate.issues.includes('Periksa pasangan gambar sumber.')) candidate.issues.push('Periksa pasangan gambar sumber.');
      }
    }
  }
  return {questions, images, scannedPages: pages.filter(page => !page.lines.some(line => line.text.trim())).map(page => page.number)};
}
