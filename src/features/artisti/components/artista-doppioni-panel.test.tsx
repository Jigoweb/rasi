import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const getPossibiliDoppioni = jest.fn()
const unisciArtisti = jest.fn()

jest.mock('@/features/artisti/services/artisti.service', () => ({
  getPossibiliDoppioni: (...args: unknown[]) => getPossibiliDoppioni(...args),
  unisciArtisti: (...args: unknown[]) => unisciArtisti(...args),
}))
jest.mock('@/shared/lib/toast', () => ({ notifyError: jest.fn(), notifySuccess: jest.fn() }))

import { ArtistaDoppioniPanel } from './artista-doppioni-panel'

const doppione = {
  artista_id: 'a1',
  doppione_id: 'a2',
  cognome: 'VERBENI',
  nome: 'LUCA',
  tipologia_artista: 'AIE',
  tipologia_doppione: 'PRODUTTORE',
  motivo: 'stesso cognome e nome',
}

describe('ArtistaDoppioniPanel', () => {
  beforeEach(() => {
    getPossibiliDoppioni.mockReset()
    unisciArtisti.mockReset()
  })

  it('non mostra nulla senza doppioni', async () => {
    getPossibiliDoppioni.mockResolvedValue({ data: [], error: null })
    const { container } = render(<ArtistaDoppioniPanel artistaId="a1" canMerge />)
    await waitFor(() => expect(getPossibiliDoppioni).toHaveBeenCalledWith('a1'))
    expect(container).toBeEmptyDOMElement()
  })

  it('unisce il doppione nella scheda corrente', async () => {
    getPossibiliDoppioni.mockResolvedValueOnce({ data: [doppione], error: null }).mockResolvedValue({ data: [], error: null })
    unisciArtisti.mockResolvedValue({ data: { tipologia: 'AIE_PRODUTTORE', brani: 3 }, error: null })
    const onMerged = jest.fn()
    render(<ArtistaDoppioniPanel artistaId="a1" canMerge onMerged={onMerged} />)

    expect(await screen.findByText('Possibile doppione in anagrafica')).toBeInTheDocument()
    expect(screen.getByText(/Produttore · stesso cognome e nome/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Unisci in questa scheda/ }))
    fireEvent.click(await screen.findByRole('button', { name: /^Unisci$/ }))

    await waitFor(() => expect(unisciArtisti).toHaveBeenCalledWith('a1', 'a2'))
    await waitFor(() => expect(onMerged).toHaveBeenCalled())
  })

  it('senza permessi non offre l’unione', async () => {
    getPossibiliDoppioni.mockResolvedValue({ data: [doppione], error: null })
    render(<ArtistaDoppioniPanel artistaId="a1" canMerge={false} />)
    expect(await screen.findByText('Possibile doppione in anagrafica')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Unisci/ })).not.toBeInTheDocument()
  })
})
