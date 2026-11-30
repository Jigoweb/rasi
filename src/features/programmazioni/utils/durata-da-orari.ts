// src/features/programmazioni/utils/durata-da-orari.ts
// Copia identica in server/src/lib/durata-da-orari.ts (build separata del
// worker): lo verifica transforms-parity.test.ts.

/** Minuti dall'inizio del giorno di un orario «HH:MM» o «HH:MM:SS». */
function minutiDaOrario(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const match = value.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  const s = match[3] ? Number(match[3]) : 0
  if (h > 23 || m > 59 || s > 59) return null
  return h * 60 + m + s / 60
}

/**
 * Durata in minuti tra ora di inizio e ora di fine (riunione RASI 30/11/2026:
 * se la programmazione non dichiara la durata si usa fine − inizio, che tiene
 * conto di tagli e pubblicità meglio della durata dell'opera).
 * Se la fine è prima dell'inizio la trasmissione passa la mezzanotte.
 * Restituisce null se manca un orario o se inizio e fine coincidono.
 */
export function durataDaOrari(oraInizio: unknown, oraFine: unknown): number | null {
  const inizio = minutiDaOrario(oraInizio)
  const fine = minutiDaOrario(oraFine)
  if (inizio === null || fine === null) return null
  let durata = fine - inizio
  if (durata < 0) durata += 24 * 60
  if (durata <= 0) return null
  return Math.round(durata)
}

/**
 * Completa la durata di una riga di programmazione: la durata del file resta
 * prioritaria; se manca e ci sono gli orari viene calcolata e marcata nei
 * metadati (`durata_da_orari: true`).
 */
export function applyDurataDaOrari<T extends Record<string, unknown>>(payload: T): T {
  const mutable = payload as Record<string, unknown>
  const durata = mutable.durata_minuti
  if (typeof durata === 'number' && Number.isFinite(durata) && durata > 0) return payload
  const calcolata = durataDaOrari(mutable.ora_inizio, mutable.ora_fine)
  if (calcolata === null) return payload
  mutable.durata_minuti = calcolata
  const meta = mutable.metadati_trasmissione
  mutable.metadati_trasmissione = {
    ...(meta && typeof meta === 'object' && !Array.isArray(meta) ? meta : {}),
    durata_da_orari: true,
  }
  return payload
}
