import { execSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const repoRoot = process.cwd()
const suiteDir = path.join(repoRoot, 'scripts/data-fixes/2026-11-30-date-swap')

const CAMPAIGNS = [
  {
    dir: '1_primafila2018',
    slug: 'primafila2018',
    id: '4ad66673-8ce5-4365-9218-e7c7b1e1df56',
  },
  {
    dir: '2_disney2023',
    slug: 'disney2023',
    id: '081f1fc2-bee2-468f-8187-3fd44b0338f2',
  },
  {
    dir: '3_disney2024_a08a7766',
    slug: 'disney2024_a08a7766',
    id: 'a08a7766-c376-49fc-bbe2-a595e0a92bf3',
  },
  {
    dir: '4_disney2024_f406204b',
    slug: 'disney2024_f406204b',
    id: 'f406204b-84a2-47c7-9c9b-4236f1ad132f',
  },
  {
    dir: '5_infinity2024',
    slug: 'infinity2024',
    id: '692ccb52-165c-4e64-881c-ee9baba37e1a',
  },
] as const

const STEPS = ['a_precount.sql', 'b_dryrun.sql', 'c_fix.sql', 'd_rollback.sql'] as const

function readSuite(relativePath: string): string {
  return readFileSync(path.join(suiteDir, relativePath), 'utf8')
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        cell += ch
      }
      continue
    }
    if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell)
      if (row.some((value) => value.length > 0)) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    if (row.some((value) => value.length > 0)) rows.push(row)
  }
  return rows
}

function rowsByHeader(text: string): Record<string, string>[] {
  const [header, ...body] = parseCsv(text)
  return body.map((cells) =>
    Object.fromEntries(header.map((name, index) => [name, cells[index] ?? ''])),
  )
}

function migrationPathsTouched(): string[] {
  const candidates = ['origin/main', 'main']
  for (const ref of candidates) {
    try {
      execSync(`git rev-parse --verify --quiet ${ref}^{commit}`, {
        cwd: repoRoot,
        stdio: 'pipe',
      })
    } catch {
      continue
    }
    const diff = execSync(`git diff --name-only ${ref}...HEAD -- supabase/migrations`, {
      cwd: repoRoot,
      encoding: 'utf8',
    })
    return diff.split('\n').map((line) => line.trim()).filter(Boolean)
  }

  // Checkout CI shallow: il base ref non c'è. Il commit corrente basta.
  const shown = execSync('git show --name-only --pretty=format: HEAD', {
    cwd: repoRoot,
    encoding: 'utf8',
  })
  return shown
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('supabase/migrations/'))
}

function walkFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walkFiles(full))
    else out.push(full)
  }
  return out
}

describe('suite SQL correzione date 2026-11-30', () => {
  it('ogni campagna ha precount, dry-run, fix e rollback', () => {
    for (const campaign of CAMPAIGNS) {
      for (const step of STEPS) {
        const file = path.join(suiteDir, 'sql', campaign.dir, step)
        expect(existsSync(file)).toBe(true)
        const sql = readFileSync(file, 'utf8')
        expect(sql).toContain(campaign.id)
        expect(sql).toContain('\\set ON_ERROR_STOP on')
        expect(sql).toContain("SET lock_timeout = '10s'")
      }
    }
    expect(readSuite('sql/00_preflight_tutte.sql')).toContain('\\set ON_ERROR_STOP on')
    expect(readSuite('sql/99_verifica_post_fix_tabella_B.sql')).toContain('\\set ON_ERROR_STOP on')
  })

  it('fix e rollback hanno backup, asserzioni e guardie di esistenza', () => {
    for (const campaign of CAMPAIGNS) {
      const backup = `public_backup.rasi_fix_backup_20261130_${campaign.slug}`
      const fix = readSuite(path.join('sql', campaign.dir, 'c_fix.sql'))
      const rollback = readSuite(path.join('sql', campaign.dir, 'd_rollback.sql'))

      expect(fix).toContain(`CREATE TABLE ${backup} AS`)
      expect(fix).toContain(`CREATE TABLE ${backup}_ind AS`)
      expect(fix).toContain('CREATE SCHEMA IF NOT EXISTS public_backup')
      expect(fix).toContain(`to_regclass('${backup}')`)
      expect(fix).toContain('tabelle di backup già presenti')
      expect(fix).toContain('RAISE EXCEPTION')
      expect(fix).toMatch(/IF n <> \d+ THEN RAISE EXCEPTION 'backup programmazioni/)
      expect(fix).toMatch(/IF ni <> \d+ THEN RAISE EXCEPTION 'backup individuazioni/)
      expect(fix).toMatch(/IF n <> \d+ THEN RAISE EXCEPTION 'lotto /)
      expect(fix).toMatch(/IF n <> \d+ THEN RAISE EXCEPTION 'individuazioni aggiornate/)

      expect(rollback).toContain(backup)
      expect(rollback).toContain(`${backup}_ind`)
      expect(rollback).toContain(`to_regclass('${backup}')`)
      expect(rollback).toContain('tabelle di backup assenti')
      if (campaign.slug === 'primafila2018') {
        expect(fix).toContain('round-trip giorno/mese fallito')
        expect(fix).not.toContain('restano % righe nel pattern invertito')
      } else {
        expect(fix).toContain('restano % righe nel pattern invertito')
      }

      expect(rollback).toContain('IF n <> nb OR ni <> nbi THEN')
      expect(rollback).toContain('RAISE EXCEPTION')
      expect(rollback).not.toMatch(/^\s*DROP TABLE/m)
    }
  })

  it('i conteggi SQL coincidono con counts.csv e counts_tabella_B.csv (761.684 righe)', () => {
    const counts = rowsByHeader(readSuite('counts.csv'))
    const tabellaB = rowsByHeader(readSuite('counts_tabella_B.csv'))
    const byId = new Map(
      counts
        .filter((row) => row.campagna !== 'TOTALE')
        .map((row) => [row.campagna_id.slice(0, 36), row]),
    )

    let rows = 0
    let changes = 0
    let individuazioni = 0

    for (const campaign of CAMPAIGNS) {
      const row = byId.get(campaign.id)
      expect(row).toBeDefined()
      const total = Number(row?.righe_totali)
      const change = Number(row?.dryrun_righe_che_cambiano)
      const audit = Number(row?.audit_27_11_righe_sbagliate)
      const ind = Number(row?.individuazioni_da_riallineare)
      expect(change).toBe(audit)
      expect(Number.isFinite(total) && total > 0).toBe(true)

      const fix = readSuite(path.join('sql', campaign.dir, 'c_fix.sql'))
      expect(fix).toContain(`IF v_tot <> ${total} THEN`)
      expect(fix).toContain(`IF v_chg <> ${change} THEN`)
      expect(fix).toContain(`IF n <> ${change} THEN RAISE EXCEPTION 'backup programmazioni`)
      expect(fix).toContain(`IF ni <> ${ind} THEN RAISE EXCEPTION 'backup individuazioni`)
      expect(fix).toContain(`IF n <> ${ind} THEN RAISE EXCEPTION 'individuazioni aggiornate`)

      const batchCounts = [...fix.matchAll(/RAISE EXCEPTION 'lotto [^']*: aggiornate % righe, attese (\d+)'/g)].map(
        (match) => Number(match[1]),
      )
      expect(batchCounts.reduce((sum, value) => sum + value, 0)).toBe(change)

      const tabellaRow = tabellaB.find((entry) => {
        if (campaign.slug === 'infinity2024') return entry.Campagna.startsWith('INFINITY')
        if (campaign.slug === 'primafila2018') return entry.Campagna.startsWith('Sky PrimaFila')
        if (campaign.slug === 'disney2023') return entry.Campagna === 'DISNEY PLUS 2023'
        if (campaign.slug === 'disney2024_a08a7766') return entry.Campagna.includes('a08a7766')
        return entry.Campagna.includes('f406204b')
      })
      expect(tabellaRow).toBeDefined()
      expect(Number(tabellaRow?.righe_da_correggere_dryrun)).toBe(change)
      expect(Number(tabellaRow?.righe_da_correggere_audit)).toBe(change)
      expect(Number(tabellaRow?.individuazioni_da_riallineare)).toBe(ind)

      rows += total
      changes += change
      individuazioni += ind
    }

    const totale = counts.find((row) => row.campagna === 'TOTALE')
    expect(rows).toBe(909076)
    expect(changes).toBe(761684)
    expect(individuazioni).toBe(28136)
    expect(Number(totale?.righe_totali)).toBe(909076)
    expect(Number(totale?.dryrun_righe_che_cambiano)).toBe(761684)
    expect(Number(totale?.individuazioni_da_riallineare)).toBe(28136)
  })

  it('INFINITY usa la campagna ricaricata 692ccb52', () => {
    const fix = readSuite('sql/5_infinity2024/c_fix.sql')
    expect(fix).toContain('692ccb52-165c-4e64-881c-ee9baba37e1a')
    expect(fix).not.toContain('ac05cdc2')
    expect(readSuite('counts.csv')).toContain('692ccb52')
    expect(readSuite('PLAN.md')).toContain('692ccb52')
  })

  it('non aggiunge migrazioni e non contiene segreti', () => {
    expect(suiteDir.includes(`${path.sep}supabase${path.sep}migrations${path.sep}`)).toBe(false)

    const status = execSync('git status --short -- supabase/migrations', {
      cwd: repoRoot,
      encoding: 'utf8',
    })
    expect(status.trim()).toBe('')
    expect(migrationPathsTouched()).toEqual([])

    const migrationFiles = walkFiles(path.join(repoRoot, 'supabase/migrations'))
    for (const file of migrationFiles) {
      const text = readFileSync(file, 'utf8')
      expect(text.includes('rasi_fix_backup_20261130')).toBe(false)
    }

    expect(existsSync(path.join(suiteDir, 'raw'))).toBe(false)
    expect(existsSync(path.join(suiteDir, 'test_locale/test_run.log'))).toBe(false)

    const secret = /postgres(?:ql)?:\/\/\S+|service_role|eyJ[A-Za-z0-9_-]{20,}|SUPABASE_SERVICE_ROLE|password\s*=\s*['"][^'"]+['"]/i
    for (const file of walkFiles(suiteDir)) {
      if (file.endsWith('.test.ts')) continue
      const text = readFileSync(file, 'utf8')
      expect(text).not.toMatch(secret)
    }

    const readme = readSuite('README.md')
    expect(readme).toMatch(/psql/)
    expect(readme).toMatch(/ON_ERROR_STOP/)
    expect(readme).toMatch(/Matteo/)
    expect(readme.toLowerCase()).toMatch(/non è una migrazione/)
    expect(existsSync(path.join(suiteDir, 'test/run_local_pg_test.sh'))).toBe(true)
  })
})
