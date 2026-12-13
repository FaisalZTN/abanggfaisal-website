import json
import unittest
from pathlib import Path

ROOT = Path(__file__).parent


class PretestBankTests(unittest.TestCase):
    bank = json.loads((ROOT / 'public/knp-pretest-skill-questions.json').read_text(encoding='utf-8'))

    def test_every_question_is_complete_and_answerable(self):
        questions = self.bank['questions']
        self.assertEqual(len(questions), 25)
        self.assertEqual([q['id'] for q in questions], list(range(1, 26)))
        for q in questions:
            with self.subTest(id=q['id']):
                self.assertEqual(len(q['options']), 5)
                self.assertEqual(len(set(q['options'])), 5)
                self.assertIn(q['correct'], range(5))
                for field in ('topic', 'source', 'question', 'explanation'):
                    self.assertTrue(q[field].strip())

    def test_pretest_is_wired_into_the_quiz_page(self):
        template = (ROOT / 'templates/metpen-quiz.html').read_text(encoding='utf-8')
        self.assertIn('<option value="knp">', template)
        self.assertIn('value="knp-pretest-skill" data-block="knp"', template)


class QuizImageTests(unittest.TestCase):
    def test_question_images_have_dimensions_matching_the_file(self):
        from PIL import Image
        checked = 0
        for path in (ROOT / 'public').glob('*questions*.json'):
            for q in json.loads(path.read_text(encoding='utf-8'))['questions']:
                if not q.get('image'):
                    continue
                with self.subTest(bank=path.name, id=q['id']):
                    width, height = Image.open(ROOT / 'public' / q['image'].lstrip('/')).size
                    self.assertEqual((q.get('imageWidth'), q.get('imageHeight')), (width, height))
                    checked += 1
        self.assertGreater(checked, 100)


if __name__ == '__main__':
    unittest.main()
