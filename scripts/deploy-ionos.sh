#!/usr/bin/env bash
set -euo pipefail

: "${IONOS_SFTP_HOST:?Set IONOS_SFTP_HOST in the SFTPIonosTonyAielloio GitHub environment}"
: "${IONOS_SFTP_USER:?Set IONOS_SFTP_USER in the SFTPIonosTonyAielloio GitHub environment}"
: "${IONOS_SFTP_PASSWORD:?Set IONOS_SFTP_PASSWORD in the SFTPIonosTonyAielloio GitHub environment}"
[[ -f dist/index.html && -f dist/.htaccess && -f dist/skills/index.html ]] || {
  echo "The production build is incomplete." >&2
  exit 1
}
if [[ ! "$IONOS_SFTP_HOST" =~ ^[[:alnum:]][[:alnum:].-]*$ ]]; then
  echo "Enter the IONOS server name without a protocol, port or path." >&2
  exit 1
fi

work=$(mktemp -d)
site=https://tony.aiello.io
proof=
transfer() {
  LFTP_PASSWORD="$IONOS_SFTP_PASSWORD" lftp --norc --env-password -u "$IONOS_SFTP_USER" "sftp://$IONOS_SFTP_HOST" <<EOF
set cmd:fail-exit yes
set net:max-retries 2
set net:timeout 20
set sftp:connect-program "ssh -a -x -oHostKeyAlgorithms=ssh-ed25519 -oStrictHostKeyChecking=yes -oUserKnownHostsFile=$work/known_hosts -oGlobalKnownHostsFile=/dev/null"
set xfer:use-temp-file yes
$1
bye
EOF
}

cleanup() {
  if [[ -n "$proof" ]]; then
    transfer "rm $proof" || echo "Could not remove temporary verification file $proof." >&2
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT

# Compare the offered public key with the ED25519 fingerprint published by IONOS.
# https://www.ionos.com/help/hosting/ssh-zugaenge-einrichten-und-verwalten/overview-of-ssh-fingerprints-in-ionos-web-hosting/
ssh-keyscan -T 15 -t ed25519 "$IONOS_SFTP_HOST" > "$work/known_hosts"
fingerprints=$(ssh-keygen -E sha256 -lf "$work/known_hosts" | awk '{print $2}' | sort -u)
if [[ "$fingerprints" != 'SHA256:1gx2w8Rtv3wCgi7Jh8myf/KVd72cRQbow03UP8P095Q' ]]; then
  echo "The server key differs from the published IONOS Web Hosting key." >&2
  exit 1
fi

fetch_page() {
  curl --fail --silent --show-error --location --compressed --proto '=https' \
    --proto-redir '=https' --max-time 25 --retry 2 "$1" --output "$work/response"
}

# A new file must be visible at this exact domain before any site file is replaced.
proof="portfolio-deploy-$(openssl rand -hex 16).txt"
openssl rand -hex 24 > "$work/proof"
transfer "put $work/proof -o $proof"
if ! fetch_page "$site/$proof" || ! cmp -s "$work/proof" "$work/response"; then
  echo "The SFTP login directory does not serve $site. Check its Directory setting in IONOS." >&2
  exit 1
fi

# Publish assets before pages that reference them. The home page switches last.
mkdir "$work/pages"
(cd dist && find . -type f -name '*.html' ! -path './index.html' \
  -exec cp --parents --target-directory="$work/pages" -- {} +)
transfer "mirror --reverse --transfer-all --no-perms --no-symlinks --exclude-glob '*.html' --exclude-glob '.htaccess' dist .
mirror --reverse --transfer-all --no-perms --no-symlinks $work/pages .
put dist/.htaccess -o .htaccess
put dist/index.html -o index.html"

for route in '' 'projects/' 'skills/' 'about/' 'biography/' 'projects/project-volga/' 'robots.txt' 'sitemap.xml'; do
  file="dist/$route"
  if [[ -d "$file" ]]; then file+="index.html"; fi
  if ! fetch_page "$site/${route}?verify=$proof" || ! cmp -s "$file" "$work/response"; then
    echo "The public URL $site/$route did not return its tested build." >&2
    exit 1
  fi
done
contact_redirect=$(curl --silent --show-error --output /dev/null --write-out '%{http_code} %{redirect_url}' \
  --max-time 25 --retry 2 "$site/contact/?verify=$proof")
if [[ "$contact_redirect" != '301 https://aiello.io/contact/#wpcf7-f358-p10-o1' ]]; then
  echo "The portfolio contact URL did not redirect to the Aiello.io contact form." >&2
  exit 1
fi
echo "Verified the portfolio pages, contact redirect, project archive, robots.txt and sitemap on $site."

# Single-use inventory requested by the owner. It prints only standard
# software names and counts. Full directory listings stay on the runner.
if [[ "$(git log -1 --format=%s)" == 'Inventory the portfolio hosting directory over verified SFTP' ]]; then
  transfer 'cls -1a' > "$work/portfolio-root-list"
  transfer 'pwd
cd ..
pwd' > "$work/portfolio-sftp-roots"
  python3 - "$work/portfolio-root-list" "$work/portfolio-sftp-roots" <<'PY'
import collections
import pathlib
import sys

build = {p.name for p in pathlib.Path("dist").iterdir()}
known = set("""
wp-admin wp-includes wp-content wp-config.php wp-config-sample.php wp-login.php
wp-settings.php wp-load.php wp-blog-header.php wp-links-opml.php wp-mail.php wp-trackback.php
wp-cron.php wp-signup.php wp-activate.php wp-comments-post.php xmlrpc.php
index.php readme.html license.txt wp-commentsrss2.php wp-pass.php
wp-register.php wp-app.php wp-rdf.php wp-rss.php wp-rss2.php wp-feed.php wp-atom.php
wordpress WordPress .well-known .htpasswd .htpasswds .user.ini php.ini .ftpquota .ftpaccess .ssh
logs log tmp cgi-bin error_log .htaccess.bak robots.txt.bak
css js img images assets static dist fonts downloads media projects
favicon.ico manifest.json index.html.bak service-worker.js sw.js
""".split())
root = {s.rstrip('/') for s in pathlib.Path(sys.argv[1]).read_text().splitlines() if s and s not in {".", ".."} and not s.startswith("portfolio-deploy-")}
extra = root - build
unknown = extra - known
print("PORTFOLIO INVENTORY build-root matches:", len(root & build), "of", len(build))
print("PORTFOLIO INVENTORY recognized extra root entries:", ", ".join(sorted(extra & known)) or "(none)")
print("PORTFOLIO INVENTORY other extra entries:", len(unknown), "including hidden:", sum(n.startswith(".") for n in unknown))
print("PORTFOLIO INVENTORY other entry types:", dict(collections.Counter(
  "hidden" if n.startswith(".") else pathlib.PurePosixPath(n).suffix.lower() if pathlib.PurePosixPath(n).suffix.lower() in {".html",".php",".zip",".gz",".jpg",".js",".css",".txt",".png",".webp",".xml",".ico",".json"} else "other"
  for n in unknown)))
roots = [line.strip() for line in pathlib.Path(sys.argv[2]).read_text().splitlines() if line.strip()]
print("PORTFOLIO INVENTORY distinct parent visible:", len(roots)==2 and roots[0] != roots[1])
PY
fi
