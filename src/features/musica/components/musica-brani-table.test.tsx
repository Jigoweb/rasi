import { render, screen, waitFor } from '@testing-library/react'
import { MusicaBraniTable } from './musica-brani-table'
import { listBrani } from '@/features/musica/services/musica.service'

jest.mock('@/features/musica/services/musica.service', () => ({
  BRANI_PAGE_SIZE: 50,
  formatDurata: (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '—'),
  listBrani: jest.fn(),
}))

describe('MusicaBraniTable', () => {
  it('mostra brani, aventi diritto abbinati e non abbinati', async () => {
    ;(listBrani as jest.Mock).mockResolvedValue({
      count: 1,
      error: null,
      data: [{
        id: 'b1',
        isrc: 'FRZ018700890',
        titolo: 'Yeke Yeke',
        album: 'Akwaba Beach',
        album_altri: ['Best of'],
        artista_principale: 'Mory Kanté',
        etichetta: 'Barclay',
        anno_pubblicazione: 1987,
        paese_pubblicazione: 'Francia',
        durata_secondi: 210,
        pubblicato: false,
        lotto_id: 'l1',
        brani_partecipazioni: [
          { id: 'p1', ruolo: 'aie_primario', artista_id: 'a1', metodo_abbinamento: 'nome', cognome_file: 'KANTÉ', nome_file: 'MORY', artisti: { id: 'a1', nome: 'Mory', cognome: 'Kanté', nome_arte: null } },
          { id: 'p2', ruolo: 'produttore', artista_id: null, metodo_abbinamento: 'non_trovato', cognome_file: 'VERBENI', nome_file: 'MAURIZIO', artisti: null },
        ],
      }],
    })

    render(<MusicaBraniTable lotti={[]} refreshKey={0} />)

    expect(await screen.findByText('Yeke Yeke')).toBeInTheDocument()
    expect(screen.getByText('Akwaba Beach (+1 album)')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Kanté, Mory' })).toHaveAttribute('href', '/dashboard/artisti/a1')
    expect(screen.getByText('VERBENI MAURIZIO (non abbinato)')).toBeInTheDocument()
    expect(screen.getByText('In revisione')).toBeInTheDocument()
    expect(screen.getByText('3:30')).toBeInTheDocument()
    await waitFor(() => expect(listBrani).toHaveBeenCalledWith({ ricerca: '', lottoId: undefined, soloNonAbbinati: false, page: 0 }))
  })
})
