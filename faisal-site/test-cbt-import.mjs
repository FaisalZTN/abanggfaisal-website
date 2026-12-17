import assert from 'node:assert/strict';
import { test } from 'node:test';

test('uses cell boundaries and attaches an early answer to the next stem', async () => {
  const { parsePages, questionProblems } = await import('./public/admin/cbt-parser.mjs');
  const page = (number, columns, lines, rules = []) => ({
    number, columns, rules, images: [], lines: lines.map(([x,y,text]) => ({x,y,text})),
  });
  const result = parsePages([
    page(1, [70, 105, 375, 540], [
      [80, 110, 'No.'], [165, 110, 'Soal dan Pilihan Ganda'], [415, 110, 'Bukti Jawaban'],
      [78, 130, '2.'], [110, 130, 'Pertanyaan awal?'], [380, 130, 'Jawaban: A'],
      [110, 144, 'A. Satu'], [380, 144, 'Bukti awal'],
      [110, 158, 'B. Opsi lama'], [380, 158, 'Jawaban: B'],
      [110, 172, 'lanjutan opsi lama'],
      [110, 200, 'Pertanyaan baru?'], [380, 172, 'Bukti berikutnya'],
      [110, 214, 'A. Merah'], [110, 228, 'B. Biru'], [110, 242, 'C. Lupa'],
      [78, 280, '3.'],
    ], [100, 120, 265, 306]),
    page(2, null, [[90, 90, '1. Catatan?'], [110, 100, 'A. Ya'], [110, 114, 'B. Tidak']]),
  ]);
  assert.deepEqual(result.questions.map(q => [q.number, q.correct, q.pages, q.included]), [
    ['2', 0, [1], true], ['', 1, [1], true], ['3', null, [1], true], ['1', null, [2], false],
  ]);
  assert.equal(result.questions[0].options[1], 'Opsi lama lanjutan opsi lama');
  assert.equal(result.questions[0].explanation, 'Bukti awal');
  assert.equal(result.questions[1].explanation, 'Bukti berikutnya');
  assert.ok(questionProblems(result.questions[1]).some(issue => issue.includes('Lupa')));
  assert.ok(result.questions[3].issues.some(issue => issue.includes('Catatan')));
});

test('a contradictory letter and option text leave the key unset', async () => {
  const { parsePages } = await import('./public/admin/cbt-parser.mjs');
  const { questions: [q] } = parsePages([{number: 1, columns: [70,105,375,540], rules: [100,300], images: [],
    lines: [[78,120,'1.'], [110,120,'Pilih warna'], [110,135,'A. Merah'], [110,150,'B. Biru'],
      [380,120,'A Biru']].map(([x,y,text]) => ({x,y,text})),
  }]);
  assert.equal(q.correct, null);
  assert.ok(q.issues.some(issue => issue.includes('bertentangan')));
});

test('reads an explicit answer and explanation in a single-column PDF', async () => {
  const { parsePages } = await import('./public/admin/cbt-parser.mjs');
  const lines = ['1. Pilih warna', 'A. Merah', 'B. Biru', 'Jawaban: Biru', 'Pembahasan dari sumber.']
    .map((text, i) => ({x: 80, y: 80 + 15 * i, text}));
  const { questions: [q] } = parsePages([{number: 1, columns: null, rules: [], images: [], lines}]);
  assert.deepEqual(q.options, ['Merah', 'Biru']);
  assert.equal(q.correct, 1);
  assert.equal(q.explanation, 'Pembahasan dari sumber.');
});
