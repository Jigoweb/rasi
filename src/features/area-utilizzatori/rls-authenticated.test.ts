import { readFileSync } from 'fs'
import { join } from 'path'

const MIGRATION = 'supabase/migrations/20261216160151_chiudi_letture_authenticated_senza_ruolo.sql'

describe('chiusura letture authenticated senza ruolo', () => {
  const sql = readFileSync(join(process.cwd(), MIGRATION), 'utf8')

  it('limita submissions e bozze CMS a is_staff(), che è admin e operatore', () => {
    expect(sql).toContain('USING ((SELECT public.is_staff()))')
    expect(sql).toContain('DROP POLICY IF EXISTS "Utenti autenticati leggono submissions"')
    expect(sql).toContain('DROP POLICY IF EXISTS "Utenti autenticati aggiornano submissions"')
    expect(sql).toContain('DROP POLICY IF EXISTS "Utenti autenticati cancellano submissions"')
    expect(sql).toContain('DROP POLICY IF EXISTS "Permetti lettura di tutte le pagine agli autenticati"')
    expect(sql).toContain('CREATE POLICY "Staff legge tutte le pagine"')
    expect(sql).not.toContain('is_staff_reader()')
  })

  it('lascia la lettura pubblica delle pagine pubblicate e l’insert dei moduli', () => {
    expect(sql).toContain('Permetti lettura pubblica delle pagine pubblicate')
    expect(sql).not.toMatch(/DROP POLICY[^;]*pagine pubblicate/i)
    expect(sql).not.toMatch(/DROP POLICY[^;]*Anonimi possono inserire/i)
  })

  it('chiude l’upload sul bucket pubblico agli authenticated senza ruolo', () => {
    expect(sql).toContain('DROP POLICY IF EXISTS "Autenticati e service caricano sul bucket pubblico"')
    expect(sql).toContain('CREATE POLICY "Staff carica sul bucket pubblico"')
    expect(sql).toContain("bucket_id = 'public-uploads'")
    expect(sql).toContain('Lettura pubblica upload sito')
  })
})
