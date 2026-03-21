'use client'

import { render, screen } from '@testing-library/react'
import { FloatingToolbar } from './floating-toolbar'

// Mock lucide-react icons
jest.mock('lucide-react', () => ({
  Pencil: jest.fn().mockReturnValue(null),
  Filter: jest.fn().mockReturnValue(null),
  BarChart3: jest.fn().mockReturnValue(null),
  Circle: jest.fn().mockReturnValue(null),
  Pentagon: jest.fn().mockReturnValue(null),
}))

describe('FloatingToolbar', () => {
  const mockOnDrawModeChange = jest.fn()
  const mockOnFilterClick = jest.fn()
  const mockOnRouteClick = jest.fn()
  const mockOnStatsClick = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders with draw mode null', () => {
    const { container } = render(
      <FloatingToolbar
        drawMode={null}
        onDrawModeChange={mockOnDrawModeChange}
        onFilterClick={mockOnFilterClick}
        onRouteClick={mockOnRouteClick}
        onStatsClick={mockOnStatsClick}
      />
    )

    expect(container.firstChild).toBeInTheDocument()
  })

  it('renders with draw mode polygon', () => {
    const { container } = render(
      <FloatingToolbar
        drawMode="polygon"
        onDrawModeChange={mockOnDrawModeChange}
        onFilterClick={mockOnFilterClick}
        onRouteClick={mockOnRouteClick}
        onStatsClick={mockOnStatsClick}
      />
    )

    expect(container.firstChild).toBeInTheDocument()
    expect(screen.getByText(/Click to add points/)).toBeInTheDocument()
  })

  it('renders with draw mode radius', () => {
    const { container } = render(
      <FloatingToolbar
        drawMode="radius"
        onDrawModeChange={mockOnDrawModeChange}
        onFilterClick={mockOnFilterClick}
        onRouteClick={mockOnRouteClick}
        onStatsClick={mockOnStatsClick}
      />
    )

    expect(container.firstChild).toBeInTheDocument()
    expect(screen.getByText(/Click center, drag for radius/)).toBeInTheDocument()
  })

  it('renders with custom className', () => {
    const { container } = render(
      <FloatingToolbar
        drawMode={null}
        onDrawModeChange={mockOnDrawModeChange}
        onFilterClick={mockOnFilterClick}
        onRouteClick={mockOnRouteClick}
        onStatsClick={mockOnStatsClick}
        className="custom-toolbar-class"
      />
    )

    expect(container.firstChild).toBeInTheDocument()
  })
})
