'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { FileText, LogOut, Menu, Music, Users, X } from 'lucide-react'
import { AVAILABLE_ROLES, useAuth } from '@/shared/contexts/auth-context'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Separator } from '@/shared/components/ui/separator'
import { AREA_UTILIZZATORI_ARTISTI, AREA_UTILIZZATORI_OPERE } from '../access'

const VOCI = [
  { name: 'Opere', href: AREA_UTILIZZATORI_OPERE, icon: FileText },
  { name: 'Artisti', href: AREA_UTILIZZATORI_ARTISTI, icon: Users },
]

/**
 * Stessa shell della banca dati interna: sidebar fissa, header mobile,
 * tabella nel contenuto. Solo Opere e Artisti, nessuna azione di staff.
 */
export function AreaShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { user, loading, signOut, userRole } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const ruolo = AVAILABLE_ROLES.find(role => role.value === userRole)
  const etichetta = ruolo?.label ?? 'Utilizzatore'
  const colore = ruolo?.value === 'utilizzatore'
    ? 'bg-sky-100 text-sky-800'
    : 'bg-gray-100 text-gray-800'

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }

  const attiva = (href: string) => pathname === href || pathname.startsWith(`${href}/`)

  return (
    <div className="min-h-screen bg-gray-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black bg-opacity-50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-6 border-b">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Music className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold">RASI</h1>
                <p className="text-sm text-gray-500">Area utilizzatori</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              aria-label="Chiudi menu"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          <nav className="flex-1 p-4 space-y-1">
            {VOCI.map(voce => {
              const isActive = attiva(voce.href)
              return (
                <Link
                  key={voce.name}
                  href={voce.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <voce.icon className="h-5 w-5" />
                  {voce.name}
                </Link>
              )
            })}
          </nav>

          <div className="p-4 border-t">
            <div className="flex items-center gap-3 mb-3">
              <div className={`rounded-full h-8 w-8 flex items-center justify-center ${colore}`}>
                <span className="text-sm font-medium">
                  {user?.email?.charAt(0).toUpperCase() || 'U'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {user?.email || 'Account'}
                </p>
                <Badge className={`text-xs mt-1 ${colore}`}>{etichetta}</Badge>
              </div>
            </div>
            <Separator className="my-3" />
            <Button
              variant="ghost"
              className="w-full justify-start text-sm text-red-600 hover:text-red-700 hover:bg-red-50"
              size="sm"
              onClick={signOut}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Esci
            </Button>
          </div>
        </div>
      </div>

      <div className="lg:pl-64">
        <div className="lg:hidden bg-white border-b px-4 py-3 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Apri menu"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-1.5 rounded-lg">
              <Music className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-lg">RASI</span>
          </div>
          <div className="w-8" />
        </div>

        <main className="p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
