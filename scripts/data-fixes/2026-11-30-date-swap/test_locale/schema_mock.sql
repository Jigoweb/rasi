-- Schema minimo che imita le tabelle/trigger rilevanti di prod (solo per test locale degli script).
-- I ruoli sono di cluster. CREATE ROLE non può stare in un blocco DO: \gexec lo lancia
-- solo se il ruolo manca, così il test si può rilanciare.
SELECT 'CREATE ROLE anon' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')\gexec
SELECT 'CREATE ROLE authenticated' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')\gexec
CREATE SCHEMA public_backup;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE campagne_programmazione (id uuid primary key, nome text, stato text, processing_by uuid, processing_started_at timestamptz, programmazioni_count bigint not null default 0);
CREATE TABLE programmazioni (id uuid primary key default gen_random_uuid(), campagna_programmazione_id uuid references campagne_programmazione(id) on delete cascade, titolo text, data_trasmissione date, data_inizio date, data_fine date);
CREATE TABLE campagne_individuazione (id uuid primary key default gen_random_uuid(), campagne_programmazione_id uuid);
CREATE TABLE individuazioni (id uuid primary key default gen_random_uuid(), campagna_individuazioni_id uuid not null, programmazione_id uuid references programmazioni(id) on delete set null, stato text default 'individuato', data_trasmissione date, data_inizio date, data_fine date);
CREATE TABLE upload_jobs (id uuid primary key default gen_random_uuid(), campagna_programmazione_id uuid, stato text);
-- trigger conteggio identico a prod
CREATE FUNCTION trg_sync_programmazioni_count_update() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN
  IF current_setting('rasi.skip_programmazioni_count_trigger', true) = 'on' THEN RETURN NULL; END IF;
  RAISE NOTICE 'count trigger eseguito';
  RETURN NULL;
END $f$;
CREATE TRIGGER trg_programmazioni_count_update AFTER UPDATE ON programmazioni REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION trg_sync_programmazioni_count_update();
CREATE FUNCTION notify_individuazione_change() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN PERFORM pg_notify('individuazione_insert', NEW.id::text); RETURN NEW; END $f$;
CREATE TRIGGER individuazioni_notify AFTER INSERT OR UPDATE ON individuazioni FOR EACH ROW EXECUTE FUNCTION notify_individuazione_change();
