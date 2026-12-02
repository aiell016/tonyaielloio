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

if [[ "$(git log -1 --format=%s)" == "Compare the verified SFTP tree with the published portfolio" ]]; then
  /usr/bin/python3 -c "import paramiko" 2>/dev/null || sudo apt-get install -y --no-install-recommends python3-paramiko
  /usr/bin/python3 - "$work/known_hosts" "$proof" <<'PY_SFTP'
import base64, json, logging, os, posixpath, stat, sys
from pathlib import Path
import paramiko
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
logging.getLogger("paramiko").setLevel(logging.CRITICAL)
client=paramiko.SSHClient()
client.load_host_keys(sys.argv[1])
client.connect(os.environ["IONOS_SFTP_HOST"],username=os.environ["IONOS_SFTP_USER"],password=os.environ["IONOS_SFTP_PASSWORD"],allow_agent=False,look_for_keys=False,timeout=30)
sftp=client.open_sftp()
seen=0
extra={}
mismatch=[]
markers={"index.html","wp-admin","wp-content","wp-includes","wp-config.php","package.json",".htaccess","index.php","composer.json","js","css",".git","objects","refs","git-daemon-export-ok","assets","favicon.ico"}
def walk(prefix=""):
 global seen
 for entry in sftp.listdir_attr(prefix or "."):
  name=entry.filename
  if name in {".",".."} or (not prefix and name==sys.argv[2]): continue
  path=posixpath.join(prefix,name)
  kind='dir' if stat.S_ISDIR(entry.st_mode) else 'file' if stat.S_ISREG(entry.st_mode) else 'link-or-special'
  local=Path("dist")/path
  if local.exists():
   if local.is_dir() and kind=='dir': walk(path)
   elif local.is_file() and kind=='file': seen+=1
   else:mismatch.append(path)
  else:
   meta={'kind':kind}
   if kind=='dir':
    try:
     entries=sftp.listdir(path);meta['count']=len(entries);meta['markers']=sorted(set(entries)&markers)
    except OSError:meta['unreadable']=True
   elif kind=='file':meta['bytes']=entry.st_size
   extra[path]=meta
walk()
here=sftp.normalize("."); parent=sftp.normalize("..")
report={'current_basename':posixpath.basename(here),'parent_distinct':here!=parent,'checked_build_files':seen,'expected_files':sum(p.is_file() for p in Path('dist').rglob('*')),'mismatch':mismatch,'extra':extra}
sftp.close();client.close()
# Return private path metadata only to the owner’s current session.
public_key=serialization.load_pem_public_key(b'-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAnFhjoSM8xMe8pynfjTv6\nYQ2tgvK1pNgghzcj+IQYaIqVtFZ59GuezLr/FwSMWpkhTzkzFeAMdTyKwQ1NYRVf\n8AY9inp5a9CZHP3w4AKARb3rUxPEwIhYMnw1d8TtCpyolzoThc7RUtFKUb/fq7EC\nzVPTzeagjzqcA3jEISg8UtuFSMRbVqRbBDFAn8jt9TYAw6d+icgcu+k5RdNrtdHN\nuKTLQiQLQY96AS9PsL4FYKrSeeoUQl+INrHBo8xr3rw7Obw5GuIgOj3YjBTPMbEV\nQMggPWuIIi5mxjzvepKtE+YS8SaDHdscj/OXl1q8a3B+3R3AgJ9PKsSzadieRdBR\n6QIDAQAB\n-----END PUBLIC KEY-----\n')
key=AESGCM.generate_key(bit_length=256); nonce=os.urandom(12)
sealed=public_key.encrypt(key,padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=None))+nonce+AESGCM(key).encrypt(nonce,json.dumps(report).encode(),None)
out=base64.b64encode(sealed).decode()
for i in range(0,len(out),2000):print("PORTFOLIO-PRIVATE-INVENTORY",i//2000,out[i:i+2000])
print("PORTFOLIO SFTP inventory complete",seen,"build files and",len(extra),"extra entries.")
PY_SFTP
fi
