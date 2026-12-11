"""Move additional public static files, then redirect the former portfolio."""
import contextlib
import hashlib
import os
import ssl
import tempfile
import time
from ftplib import FTP_TLS, error_perm
from io import BytesIO
from pathlib import Path, PurePosixPath
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import uuid4


OLD = "tony.stillmatter3d.com"
NEW = "tony.aiello.io"
AGENT = "TonyAiello-ReleaseCheck/1.0 (+https://tony.aiello.io/)"
RULES = b"""Options -Indexes
RewriteEngine On
RewriteCond %{HTTP_HOST} ^tony\\.stillmatter3d\\.com(?::[0-9]+)?$ [NC]
RewriteCond %{REQUEST_URI} !^/\\.well-known/acme-challenge/
RewriteRule ^ https://tony.aiello.io%{REQUEST_URI} [R=301,L,NE]
"""
STATIC = set("html htm txt xml json pdf apk js mjs css map png jpg jpeg gif webp svg ico avif mp4 webm mov mp3 ogg wav woff woff2 ttf otf eot zip webmanifest vtt".split())


def connect():
    for attempt in range(3):
        ftp = FTP_TLS(context=ssl.create_default_context(), timeout=30)
        try:
            ftp.connect("stillmatter3d.com", 21)
            break
        except (TimeoutError, ConnectionError):
            ftp.close()
            if attempt == 2:
                raise
            time.sleep(5 * (attempt + 1))
    ftp.login(os.environ["FTPS_USER"], os.environ["FTPS_PASSWORD"])
    ftp.prot_p()
    return ftp


def root(ftp, host):
    for candidate in (f"/{host}/public_html", f"/domains/{host}/public_html"):
        try:
            ftp.cwd(candidate)
        except error_perm:
            continue
        if ftp.pwd().rstrip("/") == candidate:
            return candidate
    raise RuntimeError(f"Could not verify the document root for {host}")


def inventory(ftp, base, folder=""):
    files = set()
    for name, attrs in ftp.mlsd(f"{base}/{folder}"):
        if name.startswith(".") or name == "cgi-bin":
            continue
        if "/" in name or any(ord(c) < 32 for c in name):
            raise RuntimeError("Invalid filename in portfolio inventory")
        rel = str(PurePosixPath(folder, name))
        if attrs["type"] == "dir":
            files.update(inventory(ftp, base, rel))
        elif attrs["type"] == "file" and not rel.endswith(".portfolio-upload"):
            files.add(rel)
    return files


def copy_extra(ftp, source, dest, rel):
    parent = PurePosixPath(rel).parent
    for part in reversed([parent, *parent.parents]):
        if str(part) != ".":
            folder = f"{dest}/{part}"
            try:
                ftp.mkd(folder)
            except error_perm:
                ftp.cwd(folder)
    target = f"{dest}/{rel}"
    temporary = target + ".portfolio-" + uuid4().hex
    with tempfile.TemporaryFile() as local:
        ftp.retrbinary(f"RETR {source}/{rel}", local.write)
        local.seek(0)
        digest = hashlib.file_digest(local, "sha256").digest()
        local.seek(0)
        ftp.storbinary(f"STOR {temporary}", local)
    check = hashlib.sha256()
    ftp.retrbinary(f"RETR {temporary}", check.update)
    if check.digest() != digest:
        raise RuntimeError(f"File transfer verification failed: {rel}")
    ftp.rename(temporary, target)


class FirstResponse(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def check_redirects():
    opener = build_opener(FirstResponse())
    for path in ("/", "/projects/on-the-radar/?from=portfolio", "/media/quiz-android.webp"):
        req = Request(f"https://{OLD}{path}", headers={"User-Agent": AGENT})
        try:
            with opener.open(req, timeout=30) as response:
                status, location = response.status, response.headers.get("Location")
        except HTTPError as error:
            status, location = error.code, error.headers.get("Location")
            error.close()
        if status != 301 or location != f"https://{NEW}{path}":
            raise RuntimeError(f"Unexpected public redirect for {path}: HTTP {status}, {location}")
        print(f"301 verified: {path}", flush=True)


def main():
    with contextlib.closing(connect()) as ftp:
        source, dest = root(ftp, OLD), root(ftp, NEW)
        current = BytesIO()
        ftp.retrbinary(f"RETR {source}/.htaccess", current.write)
        if current.getvalue() != RULES:
            source_files, dest_files = inventory(ftp, source), inventory(ftp, dest)
            extra = sorted(source_files - dest_files)
            for rel in extra:
                if PurePosixPath(rel).suffix.lower().lstrip(".") not in STATIC:
                    raise RuntimeError(f"Review unique non-static file before redirecting: {rel}")
            for rel in extra:
                copy_extra(ftp, source, dest, rel)
            print(f"Checked {len(source_files)} previous public files; copied and verified {len(extra)} additional files.", flush=True)
            temp = f"{source}/.htaccess.portfolio-{uuid4().hex}"
            ftp.storbinary(f"STOR {temp}", BytesIO(RULES))
            check = BytesIO()
            ftp.retrbinary(f"RETR {temp}", check.write)
            if check.getvalue() != RULES:
                raise RuntimeError("Redirect rules failed transfer verification.")
            ftp.rename(temp, f"{source}/.htaccess")
    check_redirects()


if __name__ == "__main__":
    main()
