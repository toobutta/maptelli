'use client'

import { useState, useRef, useEffect } from 'react'
import { Pencil, Filter, BarChart3, Circle, Pentagon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { DrawMode } from '@/types/map'

interface FloatingToolbarProps {
  drawMode: DrawMode | null
  onDrawModeChange: (mode: DrawMode | null) => void
  onFilterClick: () => void
  onRouteClick: () => void
  onStatsClick: () => void
  className?: string
}

export function FloatingToolbar({
  drawMode,
  onDrawModeChange,
  onFilterClick,
  onRouteClick,
  onStatsClick,
  className
}: FloatingToolbarProps) {
  const [showDrawMenu, setShowDrawMenu] = useState(false)
  const drawMenuRef = useRef<HTMLDivElement>(null)

  // Close draw menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (drawMenuRef.current && !drawMenuRef.current.contains(event.target as Node)) {
        setShowDrawMenu(false)
      }
    }

    if (showDrawMenu) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showDrawMenu])

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowDrawMenu(false)
        if (drawMode) {
          onDrawModeChange(null)
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [drawMode, onDrawModeChange])

  const handleDrawClick = () => {
    if (drawMode) {
      // If already in draw mode, toggle menu
      setShowDrawMenu(!showDrawMenu)
    } else {
      // If not in draw mode, show menu
      setShowDrawMenu(true)
    }
  }

  const handleDrawModeSelect = (mode: DrawMode) => {
    onDrawModeChange(mode)
    setShowDrawMenu(false)
  }

  return (
    <div
      className={cn(
        'fixed left-1/2 -translate-x-1/2 z-40',
        className
      )}
      style={{ top: '64px' }}
    >
      <div className="floating-panel flex items-center gap-1 p-1.5">
        {/* Draw Button with Submenu */}
        <div className="relative" ref={drawMenuRef}>
          <Button
            variant={drawMode ? 'default' : 'ghost'}
            size="sm"
            onClick={handleDrawClick}
            className={cn(
              'gap-2 transition-all',
              drawMode && 'bg-primary text-primary-foreground'
            )}
            aria-label="Draw territory"
            aria-expanded={showDrawMenu}
          >
            <Pencil className="h-4 w-4" />
            <span className="hidden sm:inline">Draw</span>
          </Button>

          {/* Draw Mode Submenu */}
          {showDrawMenu && (
            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 flex items-center gap-1 p-1.5 floating-panel rounded-lg">
              <Button
                variant={drawMode === 'polygon' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => handleDrawModeSelect('polygon')}
                className={cn(
                  'gap-2',
                  drawMode === 'polygon' && 'bg-[var(--draw-polygon)] text-white'
                )}
                aria-label="Draw polygon territory"
              >
                <Pentagon className="h-4 w-4" />
                <span className="hidden lg:inline">Polygon</span>
              </Button>

              <Button
                variant={drawMode === 'radius' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => handleDrawModeSelect('radius')}
                className={cn(
                  'gap-2',
                  drawMode === 'radius' && 'bg-[var(--draw-radius)] text-white'
                )}
                aria-label="Draw radius territory"
              >
                <Circle className="h-4 w-4" />
                <span className="hidden lg:inline">Radius</span>
              </Button>

              {/* Cancel draw mode if active */}
              {drawMode && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onDrawModeChange(null)
                    setShowDrawMenu(false)
                  }}
                  className="text-muted-foreground hover:text-destructive"
                >
                  Cancel
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="h-6 w-px bg-border mx-1" aria-hidden="true" />

        {/* Filter Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onFilterClick}
          className="gap-2"
          aria-label="Open filter panel"
        >
          <Filter className="h-4 w-4" />
          <span className="hidden sm:inline">Filter</span>
        </Button>

        {/* Route Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onRouteClick}
          className="gap-2"
          aria-label="Open route builder"
        >
          <BarChart3 className="h-4 w-4" />
          <span className="hidden sm:inline">Route</span>
        </Button>

        {/* Stats Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onStatsClick}
          className="gap-2"
          aria-label="Show territory statistics"
        >
          <BarChart3 className="h-4 w-4" />
          <span className="hidden sm:inline">Stats</span>
        </Button>
      </div>

      {/* Visual indicator for active draw mode */}
      {drawMode && (
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--draw-active)] text-white shadow-md">
          {drawMode === 'polygon' ? 'Click to add points, double-click to complete' : 'Click center, drag for radius'}
        </div>
      )}
    </div>
  )
}
