#!/usr/bin/env bash
# نسخة احتياطية كاملة لكل الشركات من Supabase، مشفّرة بكلمة سر (لأن المستودع عام)
# بيحتاج: SUPABASE_SERVICE_KEY و BACKUP_PASSWORD (أسرار بإعدادات GitHub)، والرابط من config.js
set -euo pipefail
cd "$(dirname "$0")/.."
URL=$(grep -oE "url: *'[^']+'" config.js | sed -E "s/url: *'([^']+)'/\1/")
: "${SUPABASE_SERVICE_KEY:?ناقص السر SUPABASE_SERVICE_KEY}" "${BACKUP_PASSWORD:?ناقص السر BACKUP_PASSWORD}"
OUT=${1:-backup-out}; rm -rf "$OUT"; mkdir -p "$OUT/data"
dump() { # جدول ← ملف JSON، صفحة صفحة (1000 سطر)
  local t=$1 order=$2 from=0 page f="$OUT/data/$1.json"; echo '[]' > "$f"
  while :; do
    page=$(curl -fsS --retry 4 --retry-delay 10 "$URL/rest/v1/$t?select=*&order=$order" \
      -H "apikey: $SUPABASE_SERVICE_KEY" -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
      -H "Range-Unit: items" -H "Range: $from-$((from + 999))")
    jq -s '.[0] + .[1]' "$f" <(echo "$page") > "$f.tmp" && mv "$f.tmp" "$f"
    [ "$(echo "$page" | jq length)" -lt 1000 ] && break
    from=$((from + 1000))
  done
  echo "  $t: $(jq length "$f") سطر"
}
dump companies id
dump members company_id,user_id
dump records company_id,kind,id
dump collectors company_id
dump pos_requests company_id
dump counters company_id,key
dump rejected_edits id
# تأكد إنه النسخة مش فاضية (إذا المفتاح غلط بترجع فاضية)
[ "$(jq length "$OUT/data/companies.json")" -gt 0 ] || { echo "::error::ما في ولا شركة بالنسخة — تأكد من السر SUPABASE_SERVICE_KEY"; exit 1; }
NAME="daftar-backup-$(date -u +%Y-%m-%d)"
tar -czf - -C "$OUT" data | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSWORD -out "$OUT/$NAME.tar.gz.enc"
rm -rf "$OUT/data"
echo "✓ $OUT/$NAME.tar.gz.enc ($(du -h "$OUT/$NAME.tar.gz.enc" | cut -f1))"
