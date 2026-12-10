#!/usr/bin/env bash
# فك تشفير نسخة: bash tools/restore-backup.sh daftar-backup-2026-12-10.tar.gz.enc
# بيسألك كلمة السر (BACKUP_PASSWORD)، وبيطلّع مجلد data فيه كل جدول بملف JSON
set -euo pipefail
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$1" | tar -xzf -
echo "✓ انفكّت بمجلد data/"
