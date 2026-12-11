#!/usr/bin/env bash
# Ciclo locale della correzione date 2026-11-30.
# Crea un database temporaneo (createdb, oppure un container Postgres su 127.0.0.1)
# e non legge DB_URL / DATABASE_URL: non può puntare a produzione.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SQL="$ROOT/sql"
MOCK="$ROOT/test_locale"

if ! command -v psql >/dev/null 2>&1 || ! command -v createdb >/dev/null 2>&1; then
  echo "Servono psql e createdb." >&2
  exit 2
fi

DBNAME="rasi_date_swap_test_$$"
DOCKER_NAME=""
cleanup() {
  if [[ -n "$DOCKER_NAME" ]]; then
    docker rm -f "$DOCKER_NAME" >/dev/null 2>&1 || true
  elif [[ -n "${DBNAME:-}" ]]; then
    dropdb --if-exists "$DBNAME" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

if createdb "$DBNAME" >/dev/null 2>&1; then
  PSQL=(psql -X -v ON_ERROR_STOP=1 -d "$DBNAME")
else
  if ! command -v docker >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
    echo "createdb non è riuscito e Docker non è disponibile." >&2
    exit 2
  fi
  DOCKER_NAME="rasi-date-swap-pg-$$"
  DBNAME=""
  docker run -d --rm --name "$DOCKER_NAME" \
    -e POSTGRES_HOST_AUTH_METHOD=trust \
    -p 127.0.0.1::5432 postgres:16 >/dev/null
  PORT="$(docker port "$DOCKER_NAME" 5432 | head -n 1 | sed 's/.*://')"
  PSQL=(psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U postgres -d postgres)
  for _ in $(seq 1 30); do
    if "${PSQL[@]}" -c 'SELECT 1' >/dev/null 2>&1; then
      break
    fi
    sleep 1
  done
  "${PSQL[@]}" -c 'CREATE DATABASE rasi_date_swap_test'
  PSQL=(psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U postgres -d rasi_date_swap_test)
fi

echo "===== schema e dati"
"${PSQL[@]}" -f "$MOCK/schema_mock.sql"
"${PSQL[@]}" -f "$MOCK/data_mock.sql"
"${PSQL[@]}" -c "CREATE TABLE test_snap_prog AS SELECT id, data_trasmissione, data_inizio, data_fine FROM public.programmazioni;"
"${PSQL[@]}" -c "CREATE TABLE test_snap_ind AS SELECT id, programmazione_id, stato, data_trasmissione, data_inizio, data_fine FROM public.individuazioni;"
"${PSQL[@]}" -c "CREATE TABLE test_snap_camp AS SELECT id, programmazioni_count, stato FROM public.campagne_programmazione;"

diff_count() {
  "${PSQL[@]}" -tA -c "
    SELECT
      (SELECT count(*) FROM (
         SELECT id, data_trasmissione, data_inizio, data_fine FROM public.programmazioni
         EXCEPT
         SELECT id, data_trasmissione, data_inizio, data_fine FROM test_snap_prog
       ) d)
      +
      (SELECT count(*) FROM (
         SELECT id, data_trasmissione, data_inizio, data_fine FROM test_snap_prog
         EXCEPT
         SELECT id, data_trasmissione, data_inizio, data_fine FROM public.programmazioni
       ) d)
      +
      (SELECT count(*) FROM (
         SELECT id, stato, data_trasmissione, data_inizio, data_fine FROM public.individuazioni
         EXCEPT
         SELECT id, stato, data_trasmissione, data_inizio, data_fine FROM test_snap_ind
       ) d)
      +
      (SELECT count(*) FROM (
         SELECT id, stato, data_trasmissione, data_inizio, data_fine FROM test_snap_ind
         EXCEPT
         SELECT id, stato, data_trasmissione, data_inizio, data_fine FROM public.individuazioni
       ) d);
  "
}

expect_diff() {
  local expected="$1"
  local actual
  actual="$(diff_count | tr -d '[:space:]')"
  if [[ "$actual" != "$expected" ]]; then
    echo "Diff righe atteso $expected, ottenuto $actual" >&2
    exit 1
  fi
}

echo "===== preflight"
preflight="$("${PSQL[@]}" --csv -f "$SQL/00_preflight_tutte.sql")"
printf '%s\n' "$preflight"
printf '%s\n' "$preflight" | python3 -c '
import csv, sys
rows = list(csv.reader(sys.stdin))
bad = [row for row in rows[1:] if len(row) > 1 and row[1].lower() in {"f", "false"}]
sys.exit(1 if bad or len(rows) < 2 else 0)
'
expect_diff 0

run_cycle() {
  local dir="$1"
  local change="$2"
  local ind="$3"
  local rerun_guard="$4"
  local log
  log="$(mktemp)"
  echo "===== $dir precount + dry-run"
  "${PSQL[@]}" -f "$SQL/$dir/a_precount.sql" >/dev/null
  "${PSQL[@]}" -f "$SQL/$dir/b_dryrun.sql" >/dev/null
  expect_diff 0

  echo "===== $dir fix"
  set +e
  "${PSQL[@]}" -f "$SQL/$dir/c_fix.sql" >"$log" 2>&1
  local code=$?
  set -e
  cat "$log"
  if [[ "$code" -ne 0 ]]; then
    exit "$code"
  fi
  if grep -q "count trigger eseguito" "$log"; then
    echo "Il trigger di conteggio non è stato saltato" >&2
    exit 1
  fi
  if ! grep -q "OK ${dir#*_}: verifica finale superata" "$log"; then
    echo "Manca la NOTICE di verifica finale" >&2
    exit 1
  fi
  expect_diff "$(( (change + ind) * 2 ))"

  echo "===== $dir rilancio (deve fermarsi sui conteggi)"
  set +e
  "${PSQL[@]}" -f "$SQL/$dir/c_fix.sql" >"$log" 2>&1
  local code=$?
  set -e
  if [[ "$code" -eq 0 ]]; then
    echo "Il secondo c_fix non si è fermato" >&2
    exit 1
  fi
  if ! grep -q "$rerun_guard" "$log"; then
    echo "Fallimento inatteso del rilancio (atteso: $rerun_guard):" >&2
    cat "$log" >&2
    exit 1
  fi
  expect_diff "$(( (change + ind) * 2 ))"

  echo "===== $dir rollback"
  "${PSQL[@]}" -f "$SQL/$dir/d_rollback.sql"
  expect_diff 0

  echo "===== $dir rilancio dopo rollback (backup già presenti)"
  set +e
  "${PSQL[@]}" -f "$SQL/$dir/c_fix.sql" >"$log" 2>&1
  code=$?
  set -e
  if [[ "$code" -eq 0 ]]; then
    echo "c_fix è ripartito con i backup ancora presenti" >&2
    exit 1
  fi
  if ! grep -q "tabelle di backup già presenti" "$log"; then
    echo "Manca la guardia sui backup:" >&2
    cat "$log" >&2
    exit 1
  fi
  expect_diff 0
  rm -f "$log"
}

run_cycle 5_infinity2024 70356 10177 "righe da correggere"
run_cycle 3_disney2024_a08a7766 106862 3391 "righe da correggere"
run_cycle 4_disney2024_f406204b 225282 7155 "righe da correggere"
run_cycle 2_disney2023 358293 7411 "righe da correggere"
# PrimaFila: il pattern giorno/mese è simmetrico, il conteggio non cambia. Blocca il backup.
run_cycle 1_primafila2018 891 2 "tabelle di backup già presenti"

echo "===== verifica post-fix (sola lettura, dopo i rollback)"
"${PSQL[@]}" -f "$SQL/99_verifica_post_fix_tabella_B.sql" >/dev/null

camp_diff="$("${PSQL[@]}" -tA -c "
  SELECT count(*) FROM (
    SELECT id, programmazioni_count, stato FROM public.campagne_programmazione
    EXCEPT
    SELECT id, programmazioni_count, stato FROM test_snap_camp
  ) d;
")"
camp_diff="$(echo "$camp_diff" | tr -d '[:space:]')"
if [[ "$camp_diff" != "0" ]]; then
  echo "programmazioni_count o stato campagna cambiati: $camp_diff" >&2
  exit 1
fi

echo "OK ciclo completo: precount, dry-run, fix, rilancio bloccato, rollback, stato iniziale"
