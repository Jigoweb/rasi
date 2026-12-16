import {
  canAccessAreaUtilizzatori,
  denyAreaPath,
  isAreaUtilizzatoriPath,
  isAreaUtilizzatoriPublicPath,
  landingPathForRole,
} from './access'

describe('accesso area utilizzatori', () => {
  it('lascia pubblico solo l’elenco opere video già pubblicato', () => {
    expect(isAreaUtilizzatoriPublicPath('/utilizzatori/elenco-opere-video-interpretate')).toBe(true)
    expect(isAreaUtilizzatoriPublicPath('/utilizzatori/elenco-opere-video-interpretate/abc')).toBe(true)
    expect(isAreaUtilizzatoriPublicPath('/utilizzatori/elenco-opere-video-interpretate/export')).toBe(true)
    expect(isAreaUtilizzatoriPublicPath('/utilizzatori')).toBe(false)
    expect(isAreaUtilizzatoriPublicPath('/utilizzatori/opere')).toBe(false)
  })

  it('riconosce l’area riservata senza includere l’elenco pubblico', () => {
    expect(isAreaUtilizzatoriPath('/utilizzatori')).toBe(true)
    expect(isAreaUtilizzatoriPath('/utilizzatori/opere')).toBe(true)
    expect(isAreaUtilizzatoriPath('/utilizzatori/artisti/11111111-1111-4111-8111-111111111111')).toBe(true)
    expect(isAreaUtilizzatoriPath('/utilizzatori/elenco-opere-video-interpretate')).toBe(false)
    expect(isAreaUtilizzatoriPath('/dashboard')).toBe(false)
  })

  it('fa entrare solo utilizzatore e staff interno', () => {
    for (const role of ['utilizzatore', 'admin', 'operatore', 'operatore_base', 'tirocinante']) {
      expect(canAccessAreaUtilizzatori(role)).toBe(true)
    }
    for (const role of ['artista', 'collecting', 'readonly', null, undefined, '']) {
      expect(canAccessAreaUtilizzatori(role)).toBe(false)
    }
  })

  it('manda l’utilizzatore nella propria area e gli altri in dashboard', () => {
    expect(landingPathForRole('utilizzatore')).toBe('/utilizzatori')
    expect(landingPathForRole('admin')).toBe('/dashboard')
    expect(landingPathForRole('artista')).toBe('/dashboard')
    expect(landingPathForRole(null)).toBe('/dashboard')
  })

  it('allontana artista e altri ruoli senza aprire l’area', () => {
    expect(denyAreaPath('artista')).toBe('/dashboard/profilo')
    expect(denyAreaPath('collecting')).toBe('/dashboard')
    expect(denyAreaPath(null)).toBe('/dashboard')
  })
})
