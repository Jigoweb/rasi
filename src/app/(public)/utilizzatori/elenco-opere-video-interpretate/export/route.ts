import * as XLSX from 'xlsx'
import { filtriDaSearchParams, righeExport } from '@/features/public-site/repertorio/repertorio-video'
import { getRepertorioVideoCompleto } from '@/features/public-site/repertorio/repertorio-video.server'

export const dynamic = 'force-dynamic'

/** Excel del repertorio video pubblico: una riga per opera × artista RASI. */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const filtri = filtriDaSearchParams(Object.fromEntries(url.searchParams.entries()))

  try {
    const opere = await getRepertorioVideoCompleto(filtri)
    const worksheet = XLSX.utils.json_to_sheet(righeExport(opere))
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Opere video RASI')
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer
    const data = new Date().toISOString().slice(0, 10)

    return new Response(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="RASI_elenco_opere_video_${data}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('Export repertorio video non riuscito:', error)
    return new Response('Export non disponibile in questo momento.', { status: 503 })
  }
}
