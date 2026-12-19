import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { readAppMetadataRole } from '@/shared/lib/auth-permissions'
import { canAccessAreaUtilizzatori, denyAreaPath } from './access'

type CookieToSet = { name: string; value: string; options?: Record<string, unknown> }

/**
 * Sessione dell'area. Va chiamata prima di qualsiasi RPC service_role.
 * Senza sessione → login. Ruolo non ammesso → la sua home, mai i dati.
 */
export async function requireAreaUtilizzatori(): Promise<{ role: string; email: string | null }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) {
    redirect('/auth')
  }

  const cookieStore = await cookies()
  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          for (const cookie of cookiesToSet) {
            cookieStore.set(cookie.name, cookie.value, cookie.options)
          }
        } catch {
          // In un Server Component il refresh del cookie può non essere scrivibile.
        }
      },
    },
  })

  const { data: { user } } = await supabase.auth.getUser()
  const role = readAppMetadataRole(user?.app_metadata)
  if (!user || !canAccessAreaUtilizzatori(role)) {
    redirect(user ? denyAreaPath(role) : '/auth')
  }

  return { role: role ?? 'utilizzatore', email: user.email ?? null }
}
