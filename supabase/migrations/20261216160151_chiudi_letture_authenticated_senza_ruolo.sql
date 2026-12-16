-- Chiude le letture (e le scritture collegate) aperte a qualunque
-- utente authenticated, senza controllo di ruolo.
--
-- L'utilizzatore è un utente authenticated con get_user_role() NULL.
-- Una policy TO authenticated USING (true), o auth.role() = 'authenticated',
-- gli mostra gli stessi dati di admin e operatore.
--
-- is_staff() è admin e Operatore pro: è chi oggi gestisce il CMS e le
-- richieste del sito. La lista pagine e l'inbox usano il service role
-- (ignora la RLS). Il salvataggio e il cambio stato passano dal client
-- con la sessione: admin e operatore restano ammessi, l'utilizzatore no.
--
-- Resta la SELECT pubblica delle pagine con is_published = true.
-- L'INSERT dei moduli dal sito (anon e authenticated, con il controllo
-- sul kind) non si tocca.
--
-- Non applicare al progetto jdflzupcfwdcajxfobfj senza l'ok del proprietario.

DO $preflight$
BEGIN
  IF to_regclass('public.public_form_submissions') IS NULL
     OR to_regclass('public.pages') IS NULL
     OR to_regprocedure('public.is_staff()') IS NULL THEN
    RAISE EXCEPTION
      'schema assente (public_form_submissions, pages o is_staff). Le migration sono incrementali.';
  END IF;
END
$preflight$;

DROP POLICY IF EXISTS "Utenti autenticati leggono submissions" ON public.public_form_submissions;
DROP POLICY IF EXISTS "Utenti autenticati aggiornano submissions" ON public.public_form_submissions;
DROP POLICY IF EXISTS "Utenti autenticati cancellano submissions" ON public.public_form_submissions;
DROP POLICY IF EXISTS "Utenti autenticati leggono e aggiornano submissions" ON public.public_form_submissions;

CREATE POLICY "Staff legge submissions"
  ON public.public_form_submissions
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_staff()));

CREATE POLICY "Staff aggiorna submissions"
  ON public.public_form_submissions
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_staff()))
  WITH CHECK ((SELECT public.is_staff()));

CREATE POLICY "Staff cancella submissions"
  ON public.public_form_submissions
  FOR DELETE
  TO authenticated
  USING ((SELECT public.is_staff()));

DROP POLICY IF EXISTS "Permetti lettura di tutte le pagine agli autenticati" ON public.pages;

CREATE POLICY "Staff legge tutte le pagine"
  ON public.pages
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_staff()));

-- Il bucket public-uploads è scrivibile dal CMS (sessione staff) e
-- dall'API pubblica (service role, che ignora la RLS). Un authenticated
-- senza ruolo non deve più poterci caricare file.
DROP POLICY IF EXISTS "Autenticati e service caricano sul bucket pubblico" ON storage.objects;

CREATE POLICY "Staff carica sul bucket pubblico"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'public-uploads'
    AND (SELECT public.is_staff())
  );

DO $post$
DECLARE
  v_n int;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'pages'
      AND policyname = 'Permetti lettura pubblica delle pagine pubblicate'
      AND cmd = 'SELECT'
      AND qual LIKE '%is_published%'
  ) THEN
    RAISE EXCEPTION 'manca la SELECT pubblica delle pagine pubblicate';
  END IF;

  SELECT count(*) INTO v_n
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'public_form_submissions'
    AND cmd IN ('SELECT', 'UPDATE', 'DELETE')
    AND (
      coalesce(qual, '') NOT LIKE '%is_staff%'
      OR (cmd = 'UPDATE' AND coalesce(with_check, '') NOT LIKE '%is_staff%')
    );
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'submissions: resta una policy di lettura o scrittura senza is_staff()';
  END IF;

  SELECT count(*) INTO v_n
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'pages' AND cmd = 'SELECT'
    AND qual LIKE '%auth.role()%'
    AND qual NOT LIKE '%is_staff%';
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'pages: resta una SELECT per qualunque authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Lettura pubblica upload sito'
  ) THEN
    RAISE EXCEPTION 'manca la lettura pubblica del bucket public-uploads';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Autenticati e service caricano sul bucket pubblico'
  ) THEN
    RAISE EXCEPTION 'resta la policy di upload aperta a ogni authenticated';
  END IF;
END
$post$;
