import { useState, useCallback, useRef, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'

const GEOCODE_API_URL = process.env.NEXT_PUBLIC_API_URL
  ? `${process.env.NEXT_PUBLIC_API_URL}/geocoding/geocode`
  : 'http://localhost:8000/api/v1/geocoding/geocode'

export interface GeocodeResult {
  lat: number
  lng: number
  label: string
  bbox?: [number, number, number, number] // [west, south, east, north]
  street?: string
  city?: string
  state?: string
  zip?: string
  country?: string
}

/**
 * Hook for geocoding addresses using the backend HERE API wrapper
 */
export function useGeocode(query: string, options?: { limit?: number }) {
  const [debouncedQuery, setDebouncedQuery] = useState(query)

  // Debounce the query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query)
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  return useQuery({
    queryKey: ['geocode', debouncedQuery, options?.limit],
    queryFn: async (): Promise<GeocodeResult[]> => {
      if (!debouncedQuery || debouncedQuery.length < 3) {
        return []
      }

      const response = await fetch(
        `${GEOCODE_API_URL}?q=${encodeURIComponent(debouncedQuery)}${options?.limit ? `&limit=${options.limit}` : ''}`
      )

      if (!response.ok) {
        throw new Error('Geocoding failed')
      }

      const data = await response.json()
      return data.results || []
    },
    enabled: debouncedQuery.length >= 3,
    staleTime: 10 * 60 * 1000, // 10 minutes - geocoding results are stable
    gcTime: 30 * 60 * 1000, // 30 minutes
  })
}

/**
 * Hook for reverse geocoding (coordinates to address)
 */
export function useReverseGeocode(lat: number, lng: number) {
  return useQuery({
    queryKey: ['reverse-geocode', lat, lng],
    queryFn: async (): Promise<GeocodeResult | null> => {
      const reverseUrl = GEOCODE_API_URL.replace('/geocode', '/reverse')
      const response = await fetch(
        `${reverseUrl}?lat=${lat}&lng=${lng}`
      )

      if (!response.ok) {
        throw new Error('Reverse geocoding failed')
      }

      const data = await response.json()
      return data.result || null
    },
    enabled: lat !== 0 && lng !== 0,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })
}

/**
 * Address search hook with autocomplete state management
 */
export function useAddressSearch() {
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [selectedResult, setSelectedResult] = useState<GeocodeResult | null>(null)
  const { data: results, isLoading, error } = useGeocode(query, { limit: 5 })
  const inputRef = useRef<HTMLInputElement>(null)

  const handleSelect = useCallback((result: GeocodeResult) => {
    setSelectedResult(result)
    setQuery(result.label)
    setIsOpen(false)
  }, [])

  const handleClear = useCallback(() => {
    setQuery('')
    setSelectedResult(null)
    setIsOpen(false)
    inputRef.current?.focus()
  }, [])

  return {
    query,
    setQuery,
    results: results || [],
    isLoading,
    error,
    isOpen,
    setIsOpen,
    selectedResult,
    handleSelect,
    handleClear,
    inputRef,
  }
}
