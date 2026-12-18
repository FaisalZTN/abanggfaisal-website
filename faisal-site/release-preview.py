"""Run from faisal-site. Uses the signed-in Wrangler CLI only for the fixed preview."""
import json, os, shutil, subprocess, sys, tempfile, time, uuid
from pathlib import Path


origin = 'https://codex-admin-access.abanggfaisall.pages.dev'
branch = 'codex/admin-access'
os.environ.update(WRANGLER_HIDE_BANNER='true', PYTHONUTF8='1', ADMIN_CLOUD_BUILD='1', CF_PAGES_BRANCH=branch)
binary = subprocess.check_output(['npx.cmd','--offline','-p','wrangler','where.exe','wrangler'],text=True).splitlines()[0]
cli = Path(binary).parents[1] / 'wrangler/bin/wrangler.js'
os.environ['ADMIN_WRANGLER'] = str(cli)

def query(sql):
    raw = subprocess.check_output(['node',str(cli),'d1','execute','ruang-admin-preview','--remote','--json','--command',sql],timeout=80)
    response = json.loads(raw)
    if not all(r['success'] for r in response):
        raise RuntimeError('D1 failed')
    return response[0]['results']

def deploy():
    rows = query('SELECT id,feature,title,content,published,revision FROM study_admin_items ORDER BY rowid')
    with tempfile.TemporaryDirectory() as tmp:
        data = Path(tmp)/'data.json'
        data.write_text(json.dumps([dict(success=True,results=rows)]))
        snapshot = subprocess.check_output(['node','read-admin-cloud-snapshot.mjs',str(data)])
    output = Path(subprocess.check_output([sys.executable,'admin-preview.py'],input=snapshot).decode().strip()).resolve()
    assert output.parent == Path(tempfile.gettempdir()).resolve() and output.name.startswith('athena-render-')
    try:
        site = output/'site'
        assert (site/'_worker.js').exists() and not (site/'quiz-images/local').exists()
        marker = str(uuid.uuid4())
        (site/'admin-preview-version.txt').write_text(marker)
        subprocess.run(['node',str(cli),'pages','deploy',str(site),'--project-name=abanggfaisall','--branch='+branch,'--commit-dirty=true'],check=True,timeout=600)
        for _ in range(30):
            try:
                result = subprocess.run(['node','-e',
                    "fetch(process.argv[1],{redirect:'error',signal:AbortSignal.timeout(8000)}).then(async r=>{if(!r.ok||await r.text()!==process.argv[2])process.exitCode=1})",
                    origin+'/admin-preview-version.txt?v='+marker,marker],timeout=12)
                if result.returncode == 0:
                    return
            except (OSError,subprocess.TimeoutExpired):
                pass
            time.sleep(4)
        raise RuntimeError('Preview alias not verified')
    finally:
        shutil.rmtree(output)

if __name__=='__main__':
    if sys.argv[1:] != ['bootstrap']:
        raise SystemExit('Use bootstrap to deploy the Preview code. The Worker publishes content changes.')
    deploy()
