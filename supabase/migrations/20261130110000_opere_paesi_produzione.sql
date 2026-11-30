-- Paese di produzione dell'opera (riunione RASI 30/11/2026), richiesto dal
-- file AGCOM (colonna F «Paese», es. «ITA/FRA»). Oggi il dato non c'è: la
-- colonna nasce vuota e RASI la popola dalla scheda opera.
-- Codici ISO 3166-1 alpha-3 maiuscoli, uno per paese.

ALTER TABLE public.opere
  ADD COLUMN IF NOT EXISTS paesi_produzione text[];

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'opere_paesi_produzione_iso3_check' AND conrelid = 'public.opere'::regclass
  ) THEN
    ALTER TABLE public.opere
      ADD CONSTRAINT opere_paesi_produzione_iso3_check
      CHECK (paesi_produzione IS NULL OR array_to_string(paesi_produzione, '/') ~ '^[A-Z]{3}(/[A-Z]{3})*$');
  END IF;
END
$$;

COMMENT ON COLUMN public.opere.paesi_produzione IS 'Paesi di produzione, ISO 3166-1 alpha-3 (es. {ITA,FRA}); export AGCOM come ITA/FRA';
