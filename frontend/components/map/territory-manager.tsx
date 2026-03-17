'use client'

import React, { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { 
  Draw, 
  Square, 
  Trash2, 
  Save, 
  Edit3,
  MapPin,
  Layers
} from 'lucide-react'
import type { Territory } from './nextbillion-map'

interface TerritoryManagerProps {
  territories: Territory[]
  onTerritoryAdd: (territory: Omit<Territory, 'id'>) => void
  onTerritoryEdit: (territory: Territory) => void
  onTerritoryDelete: (territoryId: string) => void
  onDrawingModeToggle: (enabled: boolean) => void
  isDrawingMode: boolean
}

const TerritoryManager: React.FC<TerritoryManagerProps> = ({
  territories,
  onTerritoryAdd,
  onTerritoryEdit,
  onTerritoryDelete,
  onDrawingModeToggle,
  isDrawingMode,
}) => {
  const [editingTerritory, setEditingTerritory] = useState<string | null>(null)
  const [newTerritoryName, setNewTerritoryName] = useState('')
  const [selectedTerritory, setSelectedTerritory] = useState<Territory | null>(null)

  const getRandomTerritoryColor = useCallback((): string => {
    const colors = [
      '#10b981', // Green
      '#3b82f6', // Blue
      '#f59e0b', // Amber
      '#ef4444', // Red
      '#8b5cf6', // Purple
      '#06b6d4', // Cyan
    ]
    return colors[Math.floor(Math.random() * colors.length)]
  }, [])

  const handleSaveTerritory = useCallback(() => {
    if (!newTerritoryName.trim()) return

    // This would typically be captured from the map drawing
    const mockBounds = {
      northeast: [0, 0] as [number, number],
      southwest: [0, 0] as [number, number],
    }

    const newTerritory: Omit<Territory, 'id'> = {
      name: newTerritoryName,
      bounds: mockBounds,
      color: getRandomTerritoryColor(),
    }

    onTerritoryAdd(newTerritory)
    setNewTerritoryName('')
    onDrawingModeToggle(false)
  }, [newTerritoryName, onTerritoryAdd, onDrawingModeToggle, getRandomTerritoryColor])

  const handleEditTerritory = useCallback((territory: Territory) => {
    setEditingTerritory(territory.id)
    setNewTerritoryName(territory.name)
  }, [])

  const handleUpdateTerritory = useCallback(() => {
    if (!editingTerritory || !newTerritoryName.trim()) return

    const territory = territories.find(t => t.id === editingTerritory)
    if (territory) {
      onTerritoryEdit({ ...territory, name: newTerritoryName })
    }
    setEditingTerritory(null)
    setNewTerritoryName('')
  }, [editingTerritory, newTerritoryName, territories, onTerritoryEdit])


  return (
    <Card className="absolute top-4 left-4 w-80 z-[1000] bg-white shadow-xl border-0 backdrop-blur-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center space-x-2">
          <Layers className="h-5 w-5" />
          <span>Territory Management</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <Button
              variant={isDrawingMode ? 'default' : 'outline'}
              size="sm"
              onClick={() => onDrawingModeToggle(!isDrawingMode)}
              className="flex-1"
            >
              <Draw className="h-4 w-4 mr-1" />
              {isDrawingMode ? 'Drawing...' : 'Draw Territory'}
            </Button>
            <Button variant="outline" size="sm">
              <Square className="h-4 w-4" />
            </Button>
          </div>

          {isDrawingMode && (
            <div className="space-y-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
              <Label htmlFor="territory-name">Territory Name</Label>
              <div className="flex space-x-2">
                <Input
                  id="territory-name"
                  value={newTerritoryName}
                  onChange={(e) => setNewTerritoryName(e.target.value)}
                  placeholder="Enter territory name"
                  className="flex-1"
                />
                <Button onClick={handleSaveTerritory} size="sm">
                  <Save className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-blue-600">
                Draw a polygon on the map to create a territory
              </p>
            </div>
          )}
        </div>

        <Separator />

        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-700">Territories ({territories.length})</h4>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {territories.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-4">
                No territories created yet
              </p>
            ) : (
              territories.map((territory) => (
                <div
                  key={territory.id}
                  className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                    selectedTerritory?.id === territory.id
                      ? 'border-blue-300 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedTerritory(territory)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: territory.color }}
                      />
                      {editingTerritory === territory.id ? (
                        <div className="flex items-center space-x-1 flex-1">
                          <Input
                            value={newTerritoryName}
                            onChange={(e) => setNewTerritoryName(e.target.value)}
                            size="sm"
                            className="h-6 text-xs"
                            autoFocus
                            onKeyPress={(e) => {
                              if (e.key === 'Enter') {
                                handleUpdateTerritory()
                              }
                            }}
                          />
                          <Button
                            onClick={handleUpdateTerritory}
                            size="sm"
                            variant="ghost"
                            className="h-6 w-6 p-0"
                          >
                            <Save className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-sm font-medium">{territory.name}</span>
                      )}
                    </div>
                    <div className="flex items-center space-x-1">
                      {editingTerritory !== territory.id && (
                        <Button
                          onClick={() => handleEditTerritory(territory)}
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0"
                        >
                          <Edit3 className="h-3 w-3" />
                        </Button>
                      )}
                      <Button
                        onClick={() => onTerritoryDelete(territory.id)}
                        size="sm"
                        variant="ghost"
                        className="h-6 w-6 p-0 text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-1 flex items-center space-x-1">
                    <MapPin className="h-3 w-3 text-gray-400" />
                    <span className="text-xs text-gray-500">
                      {territory.bounds.northeast[0].toFixed(4)}, {territory.bounds.northeast[1].toFixed(4)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {selectedTerritory && (
          <>
            <Separator />
            <div className="space-y-2">
              <h4 className="text-sm font-medium text-gray-700">Actions</h4>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" className="text-xs">
                  View Properties
                </Button>
                <Button variant="outline" size="sm" className="text-xs">
                  Export Data
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

export default TerritoryManager
