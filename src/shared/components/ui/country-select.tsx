"use client"

import * as React from "react"
import { ChevronsUpDown, Search, X } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover"
import {
  CONTINENTI,
  getContinente,
  normalizeCodicePaese,
  type Continente,
} from "@/shared/lib/paesi"
import { cn } from "@/shared/lib/utils"

export interface CountryOption {
  codice: string
  nome: string
}

interface CountrySelectProps extends Omit<React.ComponentProps<"button">, "value" | "onChange"> {
  options: CountryOption[]
  /** Codice salvato: alpha-3, oppure alpha-2 che viene mostrato già convertito. */
  value: string
  /** Emette sempre un alpha-3 della lista, oppure stringa vuota se tolto. */
  onChange: (codice: string) => void
  placeholder?: string
}

type GroupKey = Continente | "Altri"
type Group = { key: GroupKey; options: CountryOption[] }

function optionLabel(option: CountryOption): string {
  return `${option.nome} (${option.codice})`
}

/**
 * Un solo paese, stessa lista e stessi continenti del selettore multiplo
 * usato per gli artisti. Il valore emesso è ISO 3166-1 alpha-3.
 */
export function CountrySelect({
  options,
  value,
  onChange,
  placeholder = "Non presente",
  disabled = false,
  className,
  ...triggerProps
}: CountrySelectProps) {
  const [open, setOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")

  const selected = value.trim() ? normalizeCodicePaese(value) : ""
  const optionByCode = React.useMemo(
    () => new Map(options.map((option) => [option.codice, option])),
    [options],
  )
  const selectedOption = selected ? optionByCode.get(selected) : undefined
  const selectedLabel = selectedOption ? optionLabel(selectedOption) : selected

  const filteredOptions = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return options
    return options.filter(
      (option) => option.nome.toLowerCase().includes(query) || option.codice.toLowerCase().includes(query),
    )
  }, [options, searchQuery])

  const groups = React.useMemo((): Group[] => {
    const byKey = new Map<GroupKey, CountryOption[]>()
    for (const option of filteredOptions) {
      const key = getContinente(option.codice) ?? "Altri"
      byKey.set(key, [...(byKey.get(key) ?? []), option])
    }
    const order: GroupKey[] = [...CONTINENTI, "Altri"]
    return order
      .filter((key) => byKey.has(key))
      .map((key) => ({
        key,
        options: [...(byKey.get(key) ?? [])].sort((a, b) => a.nome.localeCompare(b.nome, "it")),
      }))
  }, [filteredOptions])

  const choose = (codice: string) => {
    onChange(normalizeCodicePaese(codice))
    setSearchQuery("")
    setOpen(false)
  }

  return (
    <div className="flex w-full gap-2">
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn("h-10 w-full justify-between px-3 font-normal", className)}
            {...triggerProps}
          >
            {selectedLabel ? (
              <span className="truncate">{selectedLabel}</span>
            ) : (
              <span className="truncate text-muted-foreground">{placeholder}</span>
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-72 p-0" align="start">
          <div className="border-b p-2">
            <div className="relative">
              <Search className="absolute top-2.5 left-2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca paese..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-8"
                aria-label="Cerca paese"
              />
            </div>
          </div>
          <div
            className="max-h-[300px] overflow-y-auto overscroll-contain p-2"
            onWheel={(event) => event.stopPropagation()}
          >
            {groups.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">Nessun paese trovato.</div>
            ) : (
              groups.map((group) => (
                <div key={group.key} className="mb-2">
                  <div className="sticky top-0 z-10 rounded-sm bg-muted px-2 py-1.5 text-xs font-semibold tracking-wide uppercase">
                    {group.key}
                  </div>
                  {group.options.map((option) => {
                    const label = optionLabel(option)
                    const isSelected = selected === option.codice
                    return (
                      <button
                        key={option.codice}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={cn(
                          "flex w-full rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent",
                          isSelected && "bg-accent font-medium",
                        )}
                        onClick={() => choose(option.codice)}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
      {selected ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-10 w-10 shrink-0"
          disabled={disabled}
          aria-label="Rimuovi paese di produzione"
          onClick={() => onChange("")}
        >
          <X className="h-4 w-4" />
        </Button>
      ) : null}
    </div>
  )
}
