'use client'

import { useEffect, useRef } from 'react'
import { useAddressSearch, type GeocodeResult } from '@/lib/hooks/use-geocode'
import { useMapStore } from '@/lib/stores/map-store'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { MapPin, X, Search, Loader2 } from 'lucide-react'

interface AddressSearchProps {
  placeholder?: string
  className?: string
  onResultSelect?: (result: GeocodeResult) => void
}

export function AddressSearch({ 
  placeholder = 'Search address or location...', 
  className,
  onResultSelect 
}: AddressSearchProps) {
  const {
    query,
    setQuery,
    results,
    isLoading,
    isOpen,
    setIsOpen,
    selectedResult,
    handleSelect,
    handleClear,
    inputRef,
  } = useAddressSearch()

  const { setViewport } = useMapStore()
  const containerRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [setIsOpen])

  const handleResultClick = (result: GeocodeResult) => {
    handleSelect(result)
    onResultSelect?.(result)

    // Fly to the location
    setViewport({
      latitude: result.lat,
      longitude: result.lng,
      zoom: 15,
      bearing: 0,
      pitch: 0,
    })
  }

  return (
    <div ref={containerRef} className={`relative ${className || ''}`}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder}
          className="pl-9 pr-9"
          aria-label="Search address"
        />
        {query && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
            onClick={handleClear}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Loading indicator */}
      {isLoading && query.length >= 3 && (
        <div className="absolute left-3 top-1/2 -translate-y-1/2">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Results dropdown */}
      {isOpen && results.length > 0 && (
        <Card className="absolute top-full left-0 right-0 mt-1 z-50 overflow-hidden">
          <ul role="listbox" className="py-1">
            {results.map((result, index) => (
              <li
                key={`${result.lat}-${result.lng}-${index}`}
                role="option"
                aria-selected={selectedResult?.label === result.label}
                className="flex items-start gap-3 px-3 py-2 hover:bg-accent cursor-pointer transition-colors"
                onClick={() => handleResultClick(result)}
              >
                <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{result.label}</p>
                  {(result.city || result.state || result.zip) && (
                    <p className="text-xs text-muted-foreground truncate">
                      {[result.city, result.state, result.zip].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* No results */}
      {isOpen && query.length >= 3 && !isLoading && results.length === 0 && (
        <Card className="absolute top-full left-0 right-0 mt-1 z-50 p-4">
          <p className="text-sm text-muted-foreground text-center">No results found</p>
        </Card>
      )}
    </div>
  )
}
