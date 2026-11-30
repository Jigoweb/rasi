-- Paese di produzione dell'opera (riunione RASI 30/11/2026).
-- ISO 3166-1 alpha-3 (ITA, USA, FRA). Nullable: nessuna riga viene compilata
-- qui, RASI lo inserisce a mano dalla scheda opera.
--
-- Le policy su public.opere sono di riga, non di colonna
-- (opere_select_policy, opere_insert_policy, opere_update_policy,
-- opere_delete_policy) e i GRANT sono sulla tabella. La colonna nuova è
-- coperta senza policy o permessi aggiuntivi.
--
-- Non è artisti.territorio (enum WW / WW- / ITA / ITA+).
-- Nell'export AGCOM delle opere la colonna del modello si chiama
-- «territorio» e andrà riempita da questo campo. Questo file non tocca export.

ALTER TABLE public.opere
  ADD COLUMN IF NOT EXISTS paese_produzione text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'opere_paese_produzione_alpha3'
      AND conrelid = 'public.opere'::regclass
  ) THEN
    ALTER TABLE public.opere
      ADD CONSTRAINT opere_paese_produzione_alpha3
      CHECK (paese_produzione IS NULL OR paese_produzione ~ '^[A-Z]{3}$');
  END IF;
END
$$;

COMMENT ON COLUMN public.opere.paese_produzione IS
  'Paese di produzione, ISO 3166-1 alpha-3. NULL finché non compilato. Nell''export AGCOM corrisponde alla colonna territorio.';
