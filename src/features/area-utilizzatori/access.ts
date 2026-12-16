/**
 * Accesso all'area utilizzatori.
 * Il ruolo sta in app_metadata.ruolo. Non è un valore di ruolo_utente:
 * get_user_role() resta NULL e le policy sulle tabelle non cambiano.
 * I dati si leggono solo lato server, con funzioni service_role.
 */

export const AREA_UTILIZZATORI_HOME = '/utilizzatori'
export const AREA_UTILIZZATORI_OPERE = '/utilizzatori/opere'
export const AREA_UTILIZZATORI_ARTISTI = '/utilizzatori/artisti'

/** Elenco pubblico già online: resta senza login. */
export const AREA_UTILIZZATORI_PUBLIC_PREFIX = '/utilizzatori/elenco-opere-video-interpretate'

const AREA_ROLES = new Set([
  'utilizzatore',
  'admin',
  'operatore',
  'operatore_base',
  'tirocinante',
])

export function isAreaUtilizzatoriPublicPath(pathname: string): boolean {
  return (
    pathname === AREA_UTILIZZATORI_PUBLIC_PREFIX
    || pathname.startsWith(`${AREA_UTILIZZATORI_PUBLIC_PREFIX}/`)
  )
}

/** Pagine dell'area riservata. L'elenco pubblico non ne fa parte. */
export function isAreaUtilizzatoriPath(pathname: string): boolean {
  if (isAreaUtilizzatoriPublicPath(pathname)) return false
  return pathname === AREA_UTILIZZATORI_HOME || pathname.startsWith(`${AREA_UTILIZZATORI_HOME}/`)
}

/**
 * Utilizzatore, oppure staff interno che può aprire l'area in sola lettura
 * per controllare cosa vede l'utilizzatore. Artista, collecting e ruoli
 * sconosciuti no.
 */
export function canAccessAreaUtilizzatori(role: string | null | undefined): boolean {
  return !!role && AREA_ROLES.has(role)
}

/** Dopo il login: l'utilizzatore entra nella sua area, gli altri in dashboard. */
export function landingPathForRole(role: string | null | undefined): string {
  return role === 'utilizzatore' ? AREA_UTILIZZATORI_HOME : '/dashboard'
}

/** Dove mandare chi è autenticato ma non può aprire l'area. */
export function denyAreaPath(role: string | null | undefined): string {
  if (role === 'artista') return '/dashboard/profilo'
  return '/dashboard'
}
