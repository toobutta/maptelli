'use client'

import { useMapStore } from '@/lib/stores/map-store'
import type { BasemapStyle } from '@/types/map'
import { Map, Square, Mountain } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChevronDown } from 'lucide-react'

const basemapOptions: { value: BasemapStyle; label: string; icon: React.ElementType }[] = [
  { value: 'satellite', label: 'Satellite', icon: Map },
  { value: 'streets', label: 'Streets', icon: Square },
  { value: 'outdoors', label: 'Outdoors', icon: Mountain },
]

interface BasemapSwitcherProps {
  variant?: 'dropdown' | 'segmented'
  className?: string
}

export function BasemapSwitcher({ variant = 'dropdown', className }: BasemapSwitcherProps) {
  const { basemap, setBasemap } = useMapStore()
  const currentOption = basemapOptions.find(opt => opt.value === basemap) || basemapOptions[0]

  if (variant === 'segmented') {
    return (
      <div className={`inline-flex rounded-lg border bg-background p-1 ${className || ''}`}>
        {basemapOptions.map((option) => {
          const Icon = option.icon
          return (
            <Button
              key={option.value}
              variant={basemap === option.value ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setBasemap(option.value)}
              className="flex items-center gap-2"
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{option.label}</span>
            </Button>
          )
        })}
      </div>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className={className}>
          <currentOption.icon className="h-4 w-4 mr-2" />
          {currentOption.label}
          <ChevronDown className="h-4 w-4 ml-2" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {basemapOptions.map((option) => {
          const Icon = option.icon
          return (
            <DropdownMenuItem
              key={option.value}
              onClick={() => setBasemap(option.value)}
              className={basemap === option.value ? 'bg-accent' : ''}
            >
              <Icon className="h-4 w-4 mr-2" />
              {option.label}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
