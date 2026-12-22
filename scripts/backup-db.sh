#!/usr/bin/env bash
# Sauvegarde PostgreSQL compressée de rapMake, avec rotation automatique.
# Usage : npm run db:backup
# Variables : DATABASE_URL (obligatoire), BACKUP_DIR (défaut : backups),
#             BACKUP_KEEP (nombre de fichiers conservés, défaut : 14).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# Charge .env sans écraser les variables déjà définies (CI, shell, Docker…).
if [[ -f .env ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ "$line" =~ ^[[:space:]]*# ]] && continue
    [[ -z "${line//[[:space:]]/}" ]] && continue
    [[ "$line" != *=* ]] && continue
    key="${line%%=*}"
    value="${line#*=}"
    key="${key//[[:space:]]/}"
    if [[ "$value" == \"*\" && "$value" == *\" ]]; then
      value="${value:1:${#value}-2}"
    elif [[ "$value" == \'*\' && "$value" == *\' ]]; then
      value="${value:1:${#value}-2}"
    fi
    if [[ -z "${!key-}" ]]; then
      export "$key=$value"
    fi
  done < .env
fi

: "${DATABASE_URL:?DATABASE_URL est requis (voir .env.example)}"

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Erreur : pg_dump est introuvable. Installez PostgreSQL ou utilisez Docker." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-backups}"
BACKUP_KEEP="${BACKUP_KEEP:-14}"
mkdir -p "$BACKUP_DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/rapmake-$STAMP.sql.gz"

pg_dump "$DATABASE_URL" \
  --no-owner \
  --no-privileges \
  --clean \
  --if-exists \
  | gzip -9 > "$OUT"

chmod 600 "$OUT"

# Rotation : ne garde que les N sauvegardes les plus récentes.
mapfile -t files < <(ls -1t "$BACKUP_DIR"/rapmake-*.sql.gz 2>/dev/null || true)
if (( ${#files[@]} > BACKUP_KEEP )); then
  rm -f -- "${files[@]:BACKUP_KEEP}"
fi

echo "Sauvegarde créée : $OUT ($(du -h "$OUT" | cut -f1))"
echo "Restauration : gunzip -c \"$OUT\" | psql \"\$DATABASE_URL\""
