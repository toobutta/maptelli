'use client'

import { useState, useCallback, useEffect } from 'react'
import { Circle, Pentagon, Square, Save, X, MousePointer2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { useCreateTerritory } from '@/lib/hooks/use-territories'
import type { TerritoryType } from '@/types/territory'

interface TerritoryDrawControlsProps {
  onDrawComplete?: (territory: { 
    name: string; 
    bounds: { northeast: [number, number]; southwest: [number, number] }; 
    color: string 
    geometry?: GeoJSON.Polygon 
  }) => void
  onDrawModeChange?: (mode: TerritoryType | null) => void
  onDrawStart?: () => void
  onDrawCancel?: () => void
  drawingPoints?: [number, number][]
  drawingCenter?: [number, number]
  drawingRadius?: number
}

type DrawState = 'idle' | 'drawing-polygon' | 'drawing-radius' | 'drawing-rectangle' | 'editing'

export function TerritoryDrawControls({ 
  onDrawComplete, 
  onDrawModeChange,
  onDrawStart,
  onDrawCancel,
  drawingPoints = [],
  drawingCenter,
  drawingRadius 
}: TerritoryDrawControlsProps) {
  const { toast } = useToast()
  const [drawState, setDrawState] = useState<DrawState>('idle')
  const [territoryName, setTerritoryName] = useState('')
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [drawnGeometry, setDrawnGeometry] = useState<GeoJSON.Polygon | null>(null)

  const createMutation = useCreateTerritory()
  const [drawnBounds, setDrawnBounds] = useState<{
    northeast: [number, number]
    southwest: [number, number]
  } | null>(null)

  // Sync draw state with parent
  useEffect(() => {
    onDrawModeChange?.(drawState === 'idle' ? null : 
      drawState === 'drawing-polygon' ? 'polygon' : 
      drawState === 'drawing-radius' ? 'circle' : 
      drawState === 'drawing-rectangle' ? 'rectangle' : null)
  }, [drawState, onDrawModeChange])

  const handleStartDrawing = useCallback((mode: TerritoryType) => {
    const newState = mode === 'polygon' ? 'drawing-polygon' : 
                     mode === 'circle' ? 'drawing-radius' : 'drawing-rectangle'
    setDrawState(newState)
    onDrawStart?.()
    toast({
      title: `Draw ${mode} mode`,
      description: mode === 'polygon' 
        ? 'Click to add points. Double-click to finish.' 
        : mode === 'circle'
        ? 'Click to set center, drag to set radius.'
        : 'Click and drag to draw rectangle.',
      variant: 'default',
    })
  }, [onDrawStart, toast])

  const handleCancelDrawing = useCallback(() => {
    setDrawState('idle')
    setDrawnGeometry(null)
    setDrawnBounds(null)
    onDrawCancel?.()
    toast({
      title: 'Drawing cancelled',
      description: 'Your drawn shape has been cleared.',
      variant: 'default',
    })
  }, [onDrawCancel, toast])

  const handleFinishDrawing = useCallback(() => {
    if (drawingPoints.length < 3 && drawState === 'drawing-polygon') {
      toast({
        title: 'Not enough points',
        description: 'A polygon needs at least 3 points.',
        variant: 'warning',
      })
      return
    }

    if (drawState === 'drawing-radius' && (!drawingCenter || !drawingRadius)) {
      toast({
        title: 'No radius set',
        description: 'Please drag to set the radius.',
        variant: 'warning',
      })
      return
    }

    // Convert drawing to geometry
    let geometry: GeoJSON.Polygon | undefined
    let bounds: { northeast: [number, number]; southwest: [number, number] }

    if (drawState === 'drawing-polygon' && drawingPoints.length >= 3) {
      // Close the polygon
      const closedPoints = [...drawingPoints, drawingPoints[0]]
      geometry = {
        type: 'Polygon',
        coordinates: [closedPoints.map(p => [p[0], p[1]])]
      }
      
      // Calculate bounds
      const lngs = drawingPoints.map(p => p[0])
      const lats = drawingPoints.map(p => p[1])
      bounds = {
        northeast: [Math.max(...lngs), Math.max(...lats)],
        southwest: [Math.min(...lngs), Math.min(...lats)]
      }
    } else if (drawState === 'drawing-radius' && drawingCenter && drawingRadius) {
      // Create circle polygon approximation
      const points: [number, number][] = []
      const segments = 32
      for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * 2 * Math.PI
        const lng = drawingCenter[0] + (drawingRadius / 69) * Math.cos(angle)
        const lat = drawingCenter[1] + (drawingRadius / 69) * Math.sin(angle)
        points.push([lng, lat])
      }
      geometry = {
        type: 'Polygon',
        coordinates: [points]
      }
      bounds = {
        northeast: [
          drawingCenter[0] + drawingRadius / 69,
          drawingCenter[1] + drawingRadius / 69
        ],
        southwest: [
          drawingCenter[0] - drawingRadius / 69,
          drawingCenter[1] - drawingRadius / 69
        ]
      }
    } else {
      toast({
        title: 'Drawing incomplete',
        description: 'Please complete your drawing first.',
        variant: 'warning',
      })
      return
    }

    setDrawnGeometry(geometry || null)
    setDrawnBounds(bounds)
    setShowSaveDialog(true)
  }, [drawState, drawingPoints, drawingCenter, drawingRadius, toast])

  const handleSaveTerritory = async () => {
    if (!drawnGeometry || !territoryName) return

    try {
      const color = '#3B82F6'
      
      await createMutation.mutateAsync({
        name: territoryName,
        territory_type: drawState === 'drawing-polygon' ? 'polygon' : 
                        drawState === 'drawing-radius' ? 'circle' : 'rectangle',
        geometry: drawnGeometry,
        color,
      })

      toast({
        title: 'Territory saved',
        description: 'Your territory has been saved successfully.',
      })

      setShowSaveDialog(false)
      setTerritoryName('')
      setDrawnGeometry(null)
      setDrawnBounds(null)
      setDrawState('idle')
      onDrawComplete?.({
        name: territoryName,
        bounds: drawnBounds || { northeast: [0, 0], southwest: [0, 0] },
        color,
        geometry: drawnGeometry || undefined,
      })
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to save territory.',
        variant: 'destructive',
      })
    }
  }

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drawState !== 'idle') {
        handleCancelDrawing()
      }
      if (e.key === 'Enter' && drawState !== 'idle') {
        handleFinishDrawing()
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [drawState, handleCancelDrawing, handleFinishDrawing])

  const isDrawing = drawState !== 'idle'
  const currentMode = drawState === 'drawing-polygon' ? 'polygon' : 
                      drawState === 'drawing-radius' ? 'circle' : 
                      drawState === 'drawing-rectangle' ? 'rectangle' : null

  return (
    <>
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold">Draw Territory</div>
          {isDrawing && (
            <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">
              <MousePointer2 className="h-3 w-3 mr-1" />
              {currentMode}
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Button
            variant={drawState === 'drawing-polygon' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleStartDrawing('polygon')}
            disabled={isDrawing}
            className="relative"
          >
            <Pentagon className="h-4 w-4 mr-1" />
            Polygon
            {drawState === 'drawing-polygon' && drawingPoints.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-primary-foreground text-primary text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {drawingPoints.length}
              </span>
            )}
          </Button>

          <Button
            variant={drawState === 'drawing-radius' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleStartDrawing('circle')}
            disabled={isDrawing}
          >
            <Circle className="h-4 w-4 mr-1" />
            Radius
          </Button>

          <Button
            variant={drawState === 'drawing-rectangle' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleStartDrawing('rectangle')}
            disabled={isDrawing}
          >
            <Square className="h-4 w-4 mr-1" />
            Rectangle
          </Button>
        </div>

        {isDrawing && (
          <div className="pt-2 border-t space-y-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {drawState === 'drawing-polygon' && (
                <p>Click to add points ({drawingPoints.length} points). Double-click or Enter to finish.</p>
              )}
              {drawState === 'drawing-radius' && (
                <p>Click to set center. Drag to set radius. Release to finish.</p>
              )}
              {drawState === 'drawing-rectangle' && (
                <p>Click and drag to draw rectangle.</p>
              )}
            </div>
            
            {drawState === 'drawing-polygon' && drawingPoints.length >= 3 && (
              <Button 
                size="sm" 
                onClick={handleFinishDrawing}
                className="w-full"
              >
                <Save className="h-4 w-4 mr-1" />
                Finish Polygon
              </Button>
            )}
            
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancelDrawing}
              className="w-full"
            >
              <X className="h-4 w-4 mr-1" />
              Cancel (Esc)
            </Button>
          </div>
        )}
      </Card>

      {showSaveDialog && (
        <Card className="p-4 space-y-3">
          <div className="text-sm font-semibold">Save Territory</div>

          <div className="space-y-2">
            <Label htmlFor="territory-name">Territory Name</Label>
            <Input
              id="territory-name"
              placeholder="e.g., Downtown Service Area"
              value={territoryName}
              onChange={(e) => setTerritoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && territoryName) handleSaveTerritory()
              }}
            />
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setShowSaveDialog(false)
                setTerritoryName('')
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveTerritory}
              disabled={!territoryName || createMutation.isPending}
            >
              <Save className="h-4 w-4 mr-1" />
              {createMutation.isPending ? 'Saving...' : 'Save Territory'}
            </Button>
          </div>
        </Card>
      )}
    </>
  )
}
