#!/usr/bin/env bash
set -euo pipefail

# Запуск из practice-11 с настройками PGHOST/PGPORT/PGUSER/PGDATABASE.
actual=$(psql -X -v ON_ERROR_STOP=1 -At -F '|' -f sql/04_variant.sql)
expected=$'high|5\nmedium|4\nlow|3'
if [[ "$actual" != "$expected" ]]; then
  printf 'Ожидалось:\n%s\nПолучено:\n%s\n' "$expected" "$actual" >&2
  exit 1
fi
printf 'Вариант № 4: PASS (high 5; medium 4; low 3)\n'
