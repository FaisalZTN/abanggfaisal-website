"""Apply approved Decap files in the disposable Pages checkout before rendering."""
import hashlib
import json
import os
import re
import sys
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ORIGINS = {
    "codex/admin-access": "https://codex-admin-access.abanggfaisall.pages.dev",
    "main": "https://abanggfaisal.my.id",
}
FOLDERS = ("study-osce-materials", "journal", "products", "study-blocks",
           "study-teachers", "study-lectures", "study-tutorials")
FILES = ("about-archive.json", "profile.json", "study-comments.json", "study-guidelines.json")


def sources(root):
    paths = [root / "content" / filename for filename in FILES]
    for folder in FOLDERS:
        paths.extend(sorted((root / "content" / folder).glob("*.json")))
    return {"faisal-site/" + path.relative_to(root).as_posix(): json.loads(path.read_bytes())
            for path in paths}


def apply_collections(root):
    origin = ORIGINS.get(os.environ.get("CF_PAGES_BRANCH"))
    hook = os.environ.get("ADMIN_COLLECTION_HOOK")
    if not origin or not hook or os.environ.get("CF_PAGES") != "1":
        return {}
    endpoint = origin + "/api/study-account/admin-preview/collection-build"
    digest = hashlib.sha256(hook.encode()).hexdigest()

    def download(suffix=""):
        request = Request(endpoint + suffix, headers={
            "User-Agent": "AbanggfaisalPages/1.0", "Authorization": "Bearer " + digest,
        })
        with urlopen(request, timeout=45) as response:
            return response.read()

    try:
        changes = json.loads(download())
    except HTTPError as error:
        # The preceding release predates the collection endpoint.
        body = error.read()
        if (error.code == 404 and b'not_found' in body) or (error.code == 503 and b'hook_missing' in body):
            return {}
        raise
    attempts = [{key: row[key] for key in ("path", "queued", "started")}
                for row in changes if row.get("started")]
    if attempts:
        previous_hook = sys.excepthook

        def report_failure(kind, error, trace):
            # Only send safe explanations. Tracebacks and draft values stay out of the API.
            reason = "Pembuatan situs gagal. Pemilik dapat memeriksa log build Cloudflare."
            if isinstance(error, HTTPError):
                reason = f"Unduhan aset gagal (HTTP {error.code}). Periksa gambar yang diunggah."
            elif isinstance(error, ValueError):
                reason = "Data koleksi tidak valid. Periksa isian wajib dan tautan."
                if str(error) in ("Email kontak harus berupa alamat email yang valid",
                                  "Kontak harus URL HTTPS lengkap"):
                    reason = str(error) + "."
            elif isinstance(error, KeyError):
                reason = "Ada kolom wajib yang belum tersedia di data koleksi."
            elif isinstance(error, FileNotFoundError):
                reason = "Berkas yang diperlukan untuk membuat halaman tidak ditemukan."
            payload = json.dumps({"attempts": attempts, "reason": reason}).encode()
            request = Request(endpoint, data=payload, headers={
                "User-Agent": "AbanggfaisalPages/1.0", "Authorization": "Bearer " + digest,
                "Content-Type": "application/json",
            })
            try:
                with urlopen(request, timeout=10):
                    pass
            except OSError:
                print("Gagal mengirim laporan build ke Ruang Admin.", file=sys.stderr)
            previous_hook(kind, error, trace)

        sys.excepthook = report_failure

    versions = {}
    for change in changes:
        name = change["path"]
        relative = name.removeprefix("faisal-site/content/")
        folder, _, filename = relative.partition("/")
        if relative not in FILES and not (folder in FOLDERS and re.fullmatch(r"[a-zA-Z0-9_-]+\.json", filename)):
            raise ValueError("Invalid collection path")
        path = root / "content" / relative
        versions[name] = change["queued"]
        data = json.loads(change["snapshot"])
        if data is None:
            if relative in FILES:
                raise ValueError("Required collection file")
            path.unlink(missing_ok=True)
            continue
        for image in set(re.findall(r'/uploads/([A-Za-z0-9_.-]+\.(?:jpe?g|png|webp|gif|avif))\b',
                                    json.dumps(data), re.I)):
            upload = root / "public/uploads" / image
            if not upload.exists():
                upload.write_bytes(download("?image=" + image))
        path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return versions
