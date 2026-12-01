# Genera i file SQL per campagna. Solo testo: nessuna connessione al DB.
import os
CAMPS = [
  dict(n='1', slug='primafila2018', nome='Sky PrimaFila 2018', cp='4ad66673-8ce5-4365-9218-e7c7b1e1df56',
       col='data_trasmissione', kind='dt_swap', rows=1000, change=891, strategy='RELOAD (swap = solo ponte opzionale)'),
  dict(n='2', slug='disney2023', nome='DISNEY PLUS 2023', cp='081f1fc2-bee2-468f-8187-3fd44b0338f2',
       col='data_inizio', kind='first_of_month', rows=388656, change=358293, strategy='SWAP IN PLACE'),
  dict(n='3', slug='disney2024_a08a7766', nome='DISNEY PLUS 2024 (a08a7766)', cp='a08a7766-c376-49fc-bbe2-a595e0a92bf3',
       col='data_inizio', kind='first_of_month', rows=210904, change=106862, strategy='SWAP IN PLACE'),
  dict(n='4', slug='disney2024_f406204b', nome='DISNEY PLUS 2024 (f406204b)', cp='f406204b-84a2-47c7-9c9b-4236f1ad132f',
       col='data_inizio', kind='first_of_month', rows=225282, change=225282, strategy='SWAP IN PLACE'),
  dict(n='5', slug='infinity2024', nome='INFINITY AMAZON 2024 (692ccb52, ricaricata il 27/11)', cp='692ccb52-165c-4e64-881c-ee9baba37e1a',
       col='data_inizio', kind='infinity', rows=83234, change=70356, strategy='SWAP IN PLACE'),
]

def exprs(c):
  col=c['col']; y=f"extract(year from p.{col})::int"; d=f"extract(day from p.{col})::int"; m=f"extract(month from p.{col})::int"
  if c['kind']=='dt_swap':
    crit=f"p.{col} IS NOT NULL AND {d} <= 12 AND {d} <> {m}"
    new=f"make_date({y}, {d}, {m})"
    same=f"p.{col} IS NOT NULL AND {d} = {m}"
    excl=f"p.{col} IS NOT NULL AND {d} > 12"
  else:
    crit=f"p.{col} IS NOT NULL AND {m} = 1 AND {d} BETWEEN 2 AND 12"
    new=f"make_date({y}, {d}, 1)"
    same=f"p.{col} IS NOT NULL AND {m} = 1 AND {d} = 1"
    if c['kind']=='infinity':
      crit+=f" AND p.data_fine = (make_date({y}, {d}, 1) + interval '1 month' - interval '1 day')::date"
      same+=" AND p.data_fine = make_date(extract(year from p.data_inizio)::int, 1, 31)"
    excl=f"p.{col} IS NOT NULL AND NOT (({crit}) OR ({same}))"
  return crit,new,same,excl

HDR = """-- {nome} — {title}
-- Campagna programmazione: {cp}   Colonna: {col}   Strategia: {strategy}
-- Generato il 30/11/2026 da gen_sql.py. Progetto Supabase prod: jdflzupcfwdcajxfobfj.
"""

def precount(c):
  crit,new,same,excl=exprs(c); col=c['col']
  return HDR.format(title='(a) PRE-CONTEGGI — SOLA LETTURA', **c) + f"""-- Eseguibile in qualsiasi momento: solo SELECT. Dopo la correzione "righe_da_correggere" deve essere 0 e "righe_fuori_criterio" = righe corrette (non sono più nel pattern invertito).
\\set ON_ERROR_STOP on
SET statement_timeout = '300s';
SET lock_timeout = '10s';
WITH p AS (
  SELECT p.* FROM public.programmazioni p WHERE p.campagna_programmazione_id = '{c['cp']}'
), ci AS (
  SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '{c['cp']}'
), ind AS (
  SELECT i.id, i.stato, i.programmazione_id, i.{col} AS i_val, p.{col} AS p_val,
         ({crit.replace('p.', 'p.')}) AS su_riga_da_correggere
  FROM public.individuazioni i
  LEFT JOIN public.programmazioni p ON p.id = i.programmazione_id
  WHERE i.campagna_individuazioni_id IN (SELECT id FROM ci)
)
SELECT
  '{c['slug']}' AS campagna,
  (SELECT stato::text FROM public.campagne_programmazione WHERE id = '{c['cp']}') AS stato,
  (SELECT programmazioni_count FROM public.campagne_programmazione WHERE id = '{c['cp']}') AS programmazioni_count,
  (SELECT processing_by::text FROM public.campagne_programmazione WHERE id = '{c['cp']}') AS processing_by,
  (SELECT count(*) FROM public.upload_jobs j WHERE j.campagna_programmazione_id = '{c['cp']}' AND j.stato NOT IN ('completed','error','cancelled')) AS upload_jobs_attivi,
  (SELECT count(*) FROM p) AS righe_totali,
  (SELECT count({col}) FROM p) AS righe_con_colonna,
  (SELECT min({col})::text FROM p) AS col_min,
  (SELECT max({col})::text FROM p) AS col_max,
  (SELECT count(DISTINCT extract(month FROM {col})) FROM p) AS mesi_distinti,
  (SELECT count(DISTINCT extract(day FROM {col})) FROM p) AS giorni_distinti,
  (SELECT count(DISTINCT {col}) FROM p) AS date_distinte,
  (SELECT count(*) FROM p WHERE extract(day FROM {col}) > 12) AS righe_giorno_gt12,
  (SELECT count(*) FROM p WHERE {crit}) AS righe_da_correggere,
  (SELECT count(*) FROM p WHERE {same}) AS righe_invariate_giorno_eq_mese,
  (SELECT count(*) FROM p WHERE {excl}) AS righe_fuori_criterio,
  (SELECT count(*) FROM ind) AS individuazioni_totali,
  (SELECT count(*) FROM ind WHERE stato = 'validato') AS individuazioni_validate,
  (SELECT count(*) FROM ind WHERE stato = 'respinto') AS individuazioni_respinte,
  (SELECT count(*) FROM ind WHERE programmazione_id IS NULL) AS individuazioni_senza_programmazione,
  (SELECT count(*) FROM ind WHERE i_val IS DISTINCT FROM p_val AND programmazione_id IS NOT NULL) AS individuazioni_gia_disallineate,
  (SELECT count(*) FROM ind WHERE su_riga_da_correggere AND i_val = p_val) AS individuazioni_da_correggere;
"""

def dryrun(c):
  crit,new,same,excl=exprs(c); col=c['col']
  extra_sel = ''
  if c['kind']=='infinity':
    extra_sel = """,
  count(*) FILTER (WHERE nuovo <= p.data_fine AND date_trunc('month', nuovo) = date_trunc('month', p.data_fine)) AS dopo_di_le_df_stesso_mese,
  count(*) FILTER (WHERE p.data_fine IS NOT NULL) AS righe_con_data_fine"""
  return HDR.format(title='(b) DRY-RUN — SOLA LETTURA', **c) + f"""-- Mostra valore attuale -> valore dopo lo swap, e i conteggi "dopo" simulati. Solo SELECT.
\\set ON_ERROR_STOP on
SET statement_timeout = '300s';
SET lock_timeout = '10s';

-- b1) gruppi vecchio -> nuovo (solo righe che cambierebbero)
SELECT p.{col}::text AS valore_attuale, {new}::text AS valore_nuovo, count(*) AS righe
FROM public.programmazioni p
WHERE p.campagna_programmazione_id = '{c['cp']}' AND {crit}
GROUP BY 1, 2 ORDER BY 1;

-- b2) riepilogo prima/dopo simulato sull'intera campagna
WITH sim AS (
  SELECT p.*, CASE WHEN {crit} THEN {new} ELSE p.{col} END AS nuovo,
         ({crit}) AS cambia
  FROM public.programmazioni p
  WHERE p.campagna_programmazione_id = '{c['cp']}'
)
SELECT
  '{c['slug']}' AS campagna,
  count(*) AS righe_totali,
  count(*) FILTER (WHERE cambia) AS righe_che_cambiano,
  count(*) FILTER (WHERE NOT cambia AND {col} IS NOT NULL) AS righe_invariate,
  min(nuovo)::text AS dopo_min, max(nuovo)::text AS dopo_max,
  count(DISTINCT extract(month FROM nuovo)) AS dopo_mesi_distinti,
  count(DISTINCT extract(day FROM nuovo)) AS dopo_giorni_distinti,
  count(DISTINCT nuovo) AS dopo_date_distinte,
  count(*) FILTER (WHERE extract(year FROM nuovo) <> extract(year FROM {col})) AS anno_cambiato,
  count(*) FILTER (WHERE cambia AND extract(day FROM nuovo) <> extract(month FROM {col})) AS violazioni_swap{extra_sel}
FROM sim p;

-- b3) individuazioni che verrebbero riallineate (copia della data dalla programmazione corretta)
SELECT count(*) AS individuazioni_che_cambiano,
       count(*) FILTER (WHERE i.stato = 'validato') AS di_cui_validate
FROM public.individuazioni i
JOIN public.programmazioni p ON p.id = i.programmazione_id
WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '{c['cp']}')
  AND p.campagna_programmazione_id = '{c['cp']}'
  AND {crit}
  AND i.{col} = p.{col};
"""

def fix(c, exp_ind):
  crit,new,same,excl=exprs(c); col=c['col']; s=c['slug']
  bk=f"public_backup.rasi_fix_backup_20261130_{s}"; bki=bk+'_ind'
  guard_state = "('individuata','in_review')"
  warn = ''
  if c['kind']=='dt_swap':
    warn = """-- !!! ATTENZIONE: per Sky PrimaFila 2018 la strategia scelta è il RICARICAMENTO dal file completo
-- !!! (4.371 righe) che RASI deve mandare. Questo script è solo un PONTE opzionale: corregge le 891
-- !!! date delle 1.000 righe presenti, ma non recupera le 3.371 righe mancanti. Usarlo solo se Matteo
-- !!! lo chiede esplicitamente in attesa del file.
"""
  return HDR.format(title='(c) CORREZIONE — SCRITTURA IN PROD, NON ESEGUIRE SENZA OK ESPLICITO DI MATTEO', **c) + warn + f"""-- Da lanciare con psql su connessione diretta (non pooler transaction-mode), come ruolo postgres:
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f c_fix.sql
-- Ogni blocco DO è una transazione atomica: se un'asserzione fallisce, quel blocco fa ROLLBACK da solo.
-- Valori attesi presi dal dry-run del 30/11/2026: righe da correggere = {c['change']}, individuazioni da riallineare = {exp_ind}.
\\set ON_ERROR_STOP on
SET statement_timeout = '15min';
SET lock_timeout = '10s';

-- c0) Preflight + backup (una transazione). Fallisce se la campagna è cambiata dal dry-run.
BEGIN;
DO $$
DECLARE v_stato text; v_proc uuid; v_started timestamptz; v_jobs int; v_tot int; v_chg int; v_excl int; v_ind_val int;
BEGIN
  SELECT stato::text, processing_by, processing_started_at INTO v_stato, v_proc, v_started FROM public.campagne_programmazione WHERE id = '{c['cp']}' FOR UPDATE;
  IF v_stato IS NULL THEN RAISE EXCEPTION 'campagna {c['cp']} non trovata'; END IF;
  IF v_stato NOT IN {guard_state} THEN RAISE EXCEPTION 'stato inatteso: %', v_stato; END IF;
  -- processing_by è rimasto valorizzato da run vecchi (lock mai rilasciato, 39 campagne al 30/11): blocca solo se recente.
  IF v_proc IS NOT NULL AND v_started > now() - interval '6 hours' THEN RAISE EXCEPTION 'campagna in elaborazione da %', v_started; END IF;
  SELECT count(*) INTO v_jobs FROM public.upload_jobs WHERE campagna_programmazione_id = '{c['cp']}' AND stato NOT IN ('completed','error','cancelled');
  IF v_jobs > 0 THEN RAISE EXCEPTION 'upload_jobs attivi: %', v_jobs; END IF;
  SELECT count(*) INTO v_tot FROM public.programmazioni p WHERE p.campagna_programmazione_id = '{c['cp']}';
  IF v_tot <> {c['rows']} THEN RAISE EXCEPTION 'righe totali % <> attese {c['rows']}', v_tot; END IF;
  SELECT count(*) INTO v_chg FROM public.programmazioni p WHERE p.campagna_programmazione_id = '{c['cp']}' AND {crit};
  IF v_chg <> {c['change']} THEN RAISE EXCEPTION 'righe da correggere % <> attese {c['change']}', v_chg; END IF;
  SELECT count(*) INTO v_excl FROM public.programmazioni p WHERE p.campagna_programmazione_id = '{c['cp']}' AND {excl};
  IF v_excl <> 0 THEN RAISE EXCEPTION 'righe fuori criterio: % (la colonna non è più tutta nel pattern invertito)', v_excl; END IF;
  SELECT count(*) INTO v_ind_val FROM public.individuazioni i
    WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '{c['cp']}')
      AND i.stato = 'validato';
  IF v_ind_val > 0 THEN RAISE EXCEPTION 'ci sono % individuazioni validate: fermarsi e sentire Matteo', v_ind_val; END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('{bk}') IS NOT NULL OR to_regclass('{bki}') IS NOT NULL THEN
    RAISE EXCEPTION 'tabelle di backup già presenti per {s}: c_fix non è rilanciabile';
  END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS public_backup;

CREATE TABLE {bk} AS
SELECT p.id, p.campagna_programmazione_id, p.{col} AS old_value, {new} AS new_value, now() AS backed_up_at
FROM public.programmazioni p
WHERE p.campagna_programmazione_id = '{c['cp']}' AND {crit};
ALTER TABLE {bk} ADD PRIMARY KEY (id);

CREATE TABLE {bki} AS
SELECT i.id, i.programmazione_id, i.{col} AS old_value, b.new_value, now() AS backed_up_at
FROM public.individuazioni i
JOIN {bk} b ON b.id = i.programmazione_id
WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '{c['cp']}')
  AND i.{col} = b.old_value;
ALTER TABLE {bki} ADD PRIMARY KEY (id);
REVOKE ALL ON {bk}, {bki} FROM PUBLIC, anon, authenticated;

DO $$
DECLARE n int; ni int;
BEGIN
  SELECT count(*) INTO n FROM {bk};
  SELECT count(*) INTO ni FROM {bki};
  IF n <> {c['change']} THEN RAISE EXCEPTION 'backup programmazioni % <> {c['change']}', n; END IF;
  IF ni <> {exp_ind} THEN RAISE EXCEPTION 'backup individuazioni % <> {exp_ind}', ni; END IF;
END $$;
COMMIT;

-- c1) Aggiornamento programmazioni, a lotti per valore vecchio (ogni lotto = 1 transazione con asserzione sul numero di righe).
--     Il trigger del conteggio righe viene saltato (SET LOCAL): la campagna non cambia, quindi programmazioni_count resta uguale.
"""

def fix_batches(c, exp_ind, groups):
  col=c['col']; s=c['slug']; bk=f"public_backup.rasi_fix_backup_20261130_{s}"; bki=bk+'_ind'
  out=[]
  for old,new,cnt in groups:
    out.append(f"""BEGIN;
SET LOCAL rasi.skip_programmazioni_count_trigger = 'on';
DO $$
DECLARE n int;
BEGIN
  UPDATE public.programmazioni p SET {col} = b.new_value
  FROM {bk} b
  WHERE p.id = b.id AND b.old_value = DATE '{old}' AND p.{col} = b.old_value
    AND p.campagna_programmazione_id = '{c['cp']}';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> {cnt} THEN RAISE EXCEPTION 'lotto {old} -> {new}: aggiornate % righe, attese {cnt}', n; END IF;
END $$;
COMMIT;
""")
  return ''.join(out)

def fix_tail(c, exp_ind):
  crit,new,same,excl=exprs(c); col=c['col']; s=c['slug']; bk=f"public_backup.rasi_fix_backup_20261130_{s}"; bki=bk+'_ind'
  inf=''
  if c['kind']=='dt_swap':
    pattern_check = f"""  -- Lo scambio giorno/mese è simmetrico: la data corretta ha ancora giorno <= 12 e giorno <> mese.
  -- Il pattern non può dire "già corretto". Si verifica il round-trip verso il valore di backup.
  SELECT count(*) INTO n FROM public.programmazioni p
    JOIN {bk} b ON b.id = p.id
    WHERE make_date(extract(year FROM p.{col})::int, extract(day FROM p.{col})::int, extract(month FROM p.{col})::int)
          IS DISTINCT FROM b.old_value;
  IF n <> 0 THEN RAISE EXCEPTION 'round-trip giorno/mese fallito su % righe', n; END IF;
"""
  else:
    pattern_check = f"""  SELECT count(*) INTO n FROM public.programmazioni p WHERE p.campagna_programmazione_id = '{c['cp']}' AND {crit};
  IF n <> 0 THEN RAISE EXCEPTION 'restano % righe nel pattern invertito', n; END IF;
"""
  if c['kind']=='infinity':
    inf=f"""  SELECT count(*) INTO n FROM public.programmazioni p WHERE p.campagna_programmazione_id = '{c['cp']}'
    AND NOT (p.data_inizio <= p.data_fine AND date_trunc('month', p.data_inizio) = date_trunc('month', p.data_fine));
  IF n <> 0 THEN RAISE EXCEPTION 'righe con data_inizio fuori dal mese di data_fine: %', n; END IF;
"""
  return f"""
-- c2) Riallineamento individuazioni (stessa logica di copia del matching: la data è una copia della programmazione).
BEGIN;
DO $$
DECLARE n int;
BEGIN
  UPDATE public.individuazioni i SET {col} = b.new_value
  FROM {bki} b
  WHERE i.id = b.id AND i.{col} = b.old_value;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> {exp_ind} THEN RAISE EXCEPTION 'individuazioni aggiornate % <> attese {exp_ind}', n; END IF;
END $$;
COMMIT;

-- c3) Verifica finale (sola lettura, ma fallisce rumorosamente se qualcosa non torna).
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.programmazioni p WHERE p.campagna_programmazione_id = '{c['cp']}';
  IF n <> {c['rows']} THEN RAISE EXCEPTION 'righe totali % <> {c['rows']}', n; END IF;
{pattern_check}
  SELECT count(*) INTO n FROM public.programmazioni p JOIN {bk} b ON b.id = p.id WHERE p.{col} IS DISTINCT FROM b.new_value;
  IF n <> 0 THEN RAISE EXCEPTION '% righe non hanno il valore nuovo', n; END IF;
  SELECT count(*) INTO n FROM public.programmazioni p JOIN {bk} b ON b.id = p.id WHERE extract(year FROM p.{col}) <> extract(year FROM b.old_value);
  IF n <> 0 THEN RAISE EXCEPTION 'anno cambiato su % righe', n; END IF;
{inf}  SELECT count(*) INTO n FROM public.individuazioni i JOIN public.programmazioni p ON p.id = i.programmazione_id
    WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '{c['cp']}')
      AND i.{col} IS DISTINCT FROM p.{col};
  IF n <> 0 THEN RAISE EXCEPTION '% individuazioni non allineate alla programmazione', n; END IF;
  RAISE NOTICE 'OK {s}: verifica finale superata';
END $$;
-- Dopo la verifica: rilanciare a_precount.sql e confrontare con la colonna "dopo" di counts.csv.
"""

def rollback(c, exp_ind):
  col=c['col']; s=c['slug']; bk=f"public_backup.rasi_fix_backup_20261130_{s}"; bki=bk+'_ind'
  return HDR.format(title='(d) ROLLBACK — SCRITTURA IN PROD, SOLO CON OK DI MATTEO', **c) + f"""-- Ripristina i valori originali dalle tabelle di backup create da c_fix.sql.
-- Tocca solo le righe che hanno ancora il valore "nuovo" (non sovrascrive modifiche successive fatte da altri).
\\set ON_ERROR_STOP on
SET statement_timeout = '15min';
SET lock_timeout = '10s';
BEGIN;
SET LOCAL rasi.skip_programmazioni_count_trigger = 'on';
DO $$
DECLARE n int; ni int; nb int; nbi int;
BEGIN
  IF to_regclass('{bk}') IS NULL OR to_regclass('{bki}') IS NULL THEN
    RAISE EXCEPTION 'tabelle di backup assenti per {s}: rollback impossibile';
  END IF;
  SELECT count(*) INTO nb FROM {bk};
  SELECT count(*) INTO nbi FROM {bki};
  UPDATE public.programmazioni p SET {col} = b.old_value
  FROM {bk} b WHERE p.id = b.id AND p.{col} = b.new_value;
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE public.individuazioni i SET {col} = b.old_value
  FROM {bki} b WHERE i.id = b.id AND i.{col} = b.new_value;
  GET DIAGNOSTICS ni = ROW_COUNT;
  RAISE NOTICE 'rollback {s}: programmazioni %/% , individuazioni %/%', n, nb, ni, nbi;
  IF n <> nb OR ni <> nbi THEN
    RAISE EXCEPTION 'rollback parziale (programmazioni %/%, individuazioni %/%): verificare a mano prima di forzare', n, nb, ni, nbi;
  END IF;
END $$;
COMMIT;
-- Le tabelle di backup NON vengono eliminate qui. Si eliminano solo dopo la chiusura della checklist, con OK di Matteo:
--   DROP TABLE {bki}; DROP TABLE {bk};
"""
