'use client'

import { render, screen } from '@testing-library/react'
import { TerritoryDrawControls } from './territory-draw-controls'

// Mock toast hook
jest.mock('@/hooks/use-toast', () => ({
  useToast: jest.fn(() => ({
    toast: jest.fn(),
  })),
}))

// Mock API hooks
jest.mock('@/lib/hooks/use-territories', () => ({
  useCreateTerritory: jest.fn(() => ({
    mutateAsync: jest.fn().mockResolvedValue({ id: 'territory-123' }),
    isPending: false,
  })),
}))

// Mock lucide-react icons
jest.mock('lucide-react', () => ({
  Circle: jest.fn().mockReturnValue(null),
  Pentagon: jest.fn().mockReturnValue(null),
  Square: jest.fn().mockReturnValue(null),
  Save: jest.fn().mockReturnValue(null),
  X: jest.fn().mockReturnValue(null),
  MousePointer2: jest.fn().mockReturnValue(null),
}))

describe('TerritoryDrawControls', () => {
  const mockOnDrawComplete = jest.fn()
  const mockOnDrawModeChange = jest.fn()
  const mockOnDrawStart = jest.fn()
  const mockOnDrawCancel = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders the draw territory header', () => {
    render(
      <TerritoryDrawControls
        onDrawComplete={mockOnDrawComplete}
        onDrawModeChange={mockOnDrawModeChange}
        onDrawStart={mockOnDrawStart}
        onDrawCancel={mockOnDrawCancel}
      />
    )

    expect(screen.getByText('Draw Territory')).toBeInTheDocument()
  })

  it('renders polygon, radius, and rectangle buttons', () => {
    render(
      <TerritoryDrawControls
        onDrawComplete={mockOnDrawComplete}
        onDrawModeChange={mockOnDrawModeChange}
        onDrawStart={mockOnDrawStart}
        onDrawCancel={mockOnDrawCancel}
      />
    )

    expect(screen.getByText('Polygon')).toBeInTheDocument()
    expect(screen.getByText('Radius')).toBeInTheDocument()
    expect(screen.getByText('Rectangle')).toBeInTheDocument()
  })

  it('renders with drawing points', () => {
    render(
      <TerritoryDrawControls
        onDrawComplete={mockOnDrawComplete}
        onDrawModeChange={mockOnDrawModeChange}
        onDrawStart={mockOnDrawStart}
        onDrawCancel={mockOnDrawCancel}
        drawingPoints={[[-84.3, 33.7], [-84.2, 33.7]]}
      />
    )

    expect(screen.getByText('Draw Territory')).toBeInTheDocument()
  })

  it('renders with drawing center and radius', () => {
    render(
      <TerritoryDrawControls
        onDrawComplete={mockOnDrawComplete}
        onDrawModeChange={mockOnDrawModeChange}
        onDrawStart={mockOnDrawStart}
        onDrawCancel={mockOnDrawCancel}
        drawingCenter={[-84.3, 33.7]}
        drawingRadius={100}
      />
    )

    expect(screen.getByText('Draw Territory')).toBeInTheDocument()
  })
})
