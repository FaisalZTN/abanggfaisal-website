import json
import tempfile
import unittest
from html import escape
from pathlib import Path

from study import valid_date
from study_prescriptions import load_prescriptions, render_treatment, search_entries, validate

ROOT = Path(__file__).parent


def base(**changes):
    entry = {
        'id': 'contoh', 'block': 'ksi', 'system': 'kulit', 'title': 'Contoh', 'status': 'published',
        'summary': 'Ringkasan', 'definition': 'Definisi', 'diagnosis': 'Gejala',
        'regimens': [{'title': 'Terapi', 'drugs': [{'name': 'Obat', 'dose': '1 × 1'}]}],
        'sources': [{'label': 'Slide kuliah'}], 'reviewed_on': '2026-12-13', 'review_status': 'perlu-dicek',
    }
    entry.update(changes)
    return entry


class PrescriptionValidationTests(unittest.TestCase):
    blocks = {'ksi': {}, 'kms': {}, 'neuropsikiatri': {}}

    def check(self, **changes):
        validate(base(**changes), self.blocks, valid_date)

    def test_valid_entry_passes(self):
        self.check()

    def test_published_needs_definition_and_manifestations(self):
        for field in ('definition', 'diagnosis'):
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.check(**{field: ' '})

    def test_published_needs_source_review_date_and_dose(self):
        for changes in ({'sources': []}, {'reviewed_on': ''}, {'reviewed_on': '2026-13-40'}, {'regimens': []},
                        {'regimens': [{'title': 'T', 'drugs': [{'name': 'Obat', 'dose': ' '}]}]},
                        {'regimens': [{'title': 'T', 'drugs': [{'name': 'Obat', 'dose': '1',}],
                                       'prescriptions': [{'r': 'R/ x', 's': ''}]}]}):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                self.check(**changes)

    def test_published_rejects_placeholder_source(self):
        for label in ('Belum ada slide untuk topik ini', 'Isi harus diverifikasi dengan PNPK'):
            with self.subTest(label=label), self.assertRaises(ValueError):
                self.check(sources=[{'label': label}])
        self.check(status='draft', sources=[{'label': 'Belum ada slide'}])

    def test_source_url_must_be_https(self):
        with self.assertRaises(ValueError):
            self.check(sources=[{'label': 'Pedoman', 'url': 'http://example.com'}])
        self.check(sources=[{'label': 'Pedoman', 'url': 'https://example.com/pedoman'}])

    def test_unknown_system_status_block_and_review_are_rejected(self):
        for changes in ({'system': 'gigi'}, {'status': 'terbit'}, {'block': 'tidak-ada'}, {'review_status': 'x'}):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                self.check(**changes)

    def test_draft_may_be_incomplete_and_is_hidden_from_search(self):
        draft = base(status='draft', sources=[], regimens=[], diagnosis='', reviewed_on='')
        self.check(**draft)
        self.assertEqual(search_entries({'contoh': draft}, preview=False), [])
        self.assertEqual(len(search_entries({'contoh': draft}, preview=True)), 1)

    def test_file_name_must_match_id(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp, 'content', 'study-prescriptions')
            folder.mkdir(parents=True)
            (folder / 'lain.json').write_text(json.dumps(base()), encoding='utf-8')
            with self.assertRaises(ValueError):
                load_prescriptions(Path(tmp), self.blocks, valid_date)


class PublishedContentTests(unittest.TestCase):
    def test_examples_follow_all_regimens_and_keep_their_titles(self):
        item = base(regimens=[
            {'title': title, 'drugs': [{'name': name, 'dose': 'Dosis'}],
             'prescriptions': [{'r': 'R/ ' + name, 's': 'S. Aturan'}]}
            for title, name in [('Terapi A', 'A & B'), ('Terapi B', 'C')]
        ])
        html = render_treatment(item, ['Bulan'] * 12, escape, lambda data: data['article'])
        expected = ['Definisi penyakit', 'Manifestasi klinis', 'Obat dan resep',
                    'Contoh resep', 'Catatan', 'Sumber']
        self.assertEqual([part.split('</h2>')[0] for part in html.split('<h2>')[1:]], expected)
        self.assertLess(html.rindex('class="resep-drugs"'), html.index('class="resep-rx"'))
        self.assertIn('<code><b>R/</b> A &amp; B</code>', html)
        self.assertEqual(html.count('<code><b>S.</b> Aturan</code>'), 2)
        for title in ('Terapi A', 'Terapi B'):
            self.assertIn(f'class="resep-rx-head"><h3>{title}</h3>', html)

    def test_repository_content_is_valid_and_complete(self):
        blocks = {'ksi': {}, 'kms': {}, 'neuropsikiatri': {}}
        items = load_prescriptions(ROOT, blocks, valid_date)
        self.assertEqual(len(items), 36)
        counts = {}
        for item in items.values():
            if item['status'] != 'published':
                self.assertEqual(item['id'], 'blefaritis')  # belum ada sumber; tetap draft
                continue
            counts[item['system']] = counts.get(item['system'], 0) + 1
        self.assertEqual(counts, {'mata': 4, 'tht': 5, 'kulit': 6, 'neuropsikiatri': 10, 'muskuloskeletal': 10})

    def test_practice_packages_exist_in_quiz(self):
        quiz = (ROOT / 'templates/metpen-quiz.html').read_text(encoding='utf-8')
        for item in load_prescriptions(ROOT, {'ksi': {}, 'kms': {}, 'neuropsikiatri': {}}, valid_date).values():
            if item.get('practice'):
                self.assertIn(f'value="{item["practice"]}"', quiz, item['id'])

    def test_no_pediatric_dosing_in_prescriptions(self):
        for path in (ROOT / 'content/study-prescriptions').glob('*.json'):
            text = path.read_text(encoding='utf-8').lower()
            for marker in ('puyer', 'pulv', 'u/kgbb', 'dry syr'):
                self.assertNotIn(marker, text, path.name)
            if path.stem not in {'bells-palsy', 'epilepsi'}:  # These adult protocols include weight-based dosing.
                self.assertNotIn('mg/kg', text, path.name)


if __name__ == '__main__':
    unittest.main()
