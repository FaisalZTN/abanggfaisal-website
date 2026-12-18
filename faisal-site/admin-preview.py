"""Render the local admin snapshot in an isolated copy of the static site."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parent
snapshot = json.load(sys.stdin)
with tempfile.TemporaryDirectory(prefix='athena-preview-') as scratch:
    target = Path(scratch)
    for source in root.iterdir():
        if source.is_file() and source.suffix in ('.py', '.js', '.mjs', '.json'):
            shutil.copyfile(source, target / source.name)
    for folder in ('templates', 'public', 'content', 'migrations', 'node_modules', '.build-deps'):
        shutil.copytree(root / folder, target / folder,
                        ignore=lambda path, names: ['local'] if Path(path).name == 'quiz-images' and os.getenv('ADMIN_CLOUD_BUILD') == '1' else [])
    if os.getenv('ADMIN_CLOUD_BUILD') == '1':
        import re
        import hashlib
        for bank in snapshot['banks'].values():
            for question in bank['questions']:
                image = question.get('image') or ''
                if image.startswith('/api/study-account/admin-preview/images/'):
                    key = image.split('/')[-1]
                    if not re.fullmatch(r'[a-f0-9]{64}\.(jpg|png|webp)', key):
                        raise ValueError('Invalid image')
                    dest = target / 'public/quiz-images/preview' / key
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    subprocess.run(['node', os.environ['ADMIN_WRANGLER'], 'r2','object','get',
                                    'ruang-admin-preview-images/'+key,'--remote','--file',str(dest)],
                                   check=True, stdout=sys.stderr)
                    if hashlib.sha256(dest.read_bytes()).hexdigest() != dest.stem:
                        raise ValueError('Image changed')
                    question['image'] = '/quiz-images/preview/'+key
    for source in (target / 'content/study-prescriptions').glob('*.json'):
        source.unlink()
    for key, entry in snapshot['recipes'].items():
        (target / 'content/study-prescriptions' / (key + '.json')).write_text(json.dumps(entry))
    for key, bank in snapshot['banks'].items():
        path = target / 'public' / (key + '-questions.json')
        if json.loads(path.read_text()) != bank:
            path.write_text(json.dumps(bank, ensure_ascii=False), encoding='utf-8')
    subprocess.run([sys.executable, 'build.py'], cwd=target, check=True, stdout=sys.stderr)
    output = Path(tempfile.mkdtemp(prefix='athena-render-'))
    shutil.move(str(target / 'dist'), str(output / 'site'))
    print(output)
