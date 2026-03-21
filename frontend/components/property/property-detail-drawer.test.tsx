'use client'

import { render, screen } from '@testing-library/react'
import { PropertyDetailDrawer } from './property-detail-drawer'
import type { Property } from '@/types/property'

// Mock the drawer store
jest.mock('@/lib/stores/drawer-store', () => ({
  useDrawerStore: jest.fn(() => ({
    activeDrawerTab: 'overview',
    setActiveTab: jest.fn(),
  })),
}))

// Mock lucide-react icons
jest.mock('lucide-react', () => ({
  X: jest.fn().mockReturnValue(null),
  Heart: jest.fn().mockReturnValue(null),
  Home: jest.fn().mockReturnValue(null),
  Building2: jest.fn().mockReturnValue(null),
  Download: jest.fn().mockReturnValue(null),
  FileText: jest.fn().mockReturnValue(null),
  Calendar: jest.fn().mockReturnValue(null),
  Wrench: jest.fn().mockReturnValue(null),
  Sun: jest.fn().mockReturnValue(null),
  Truck: jest.fn().mockReturnValue(null),
}))

// Helper to create mock property data
const createMockProperty = (overrides: Partial<Property> = {}): Property => ({
  id: 'prop-123',
  address: '123 Test Street',
  city: 'Atlanta',
  state: 'GA',
  zip: '30301',
  county: 'Fulton',
  latitude: 33.749,
  longitude: -84.388,
  property_type: 'residential',
  geometry: {
    type: 'Polygon',
    coordinates: [[[-84.4, 33.7], [-84.3, 33.7], [-84.3, 33.8], [-84.4, 33.8], [-84.4, 33.7]]],
  },
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  ...overrides,
})

describe('PropertyDetailDrawer', () => {
  const mockOnOpenChange = jest.fn()
  const mockOnTabChange = jest.fn()
  const mockOnAction = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders property address when open', () => {
    const property = createMockProperty()
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="overview"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('123 Test Street')).toBeInTheDocument()
  })

  it('renders city, state, zip', () => {
    const property = createMockProperty()
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="overview"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('Atlanta, GA 30301')).toBeInTheDocument()
  })

  it('renders county information', () => {
    const property = createMockProperty()
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="overview"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('Fulton')).toBeInTheDocument()
  })

  it('renders property type', () => {
    const property = createMockProperty()
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="overview"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('residential')).toBeInTheDocument()
  })

  it('does not render when open is false', () => {
    const property = createMockProperty()
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={false}
        onOpenChange={mockOnOpenChange}
        activeTab="overview"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.queryByText('123 Test Street')).not.toBeInTheDocument()
  })

  it('does not render when property is null', () => {
    render(
      <PropertyDetailDrawer
        property={null}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="overview"
        onTabChange={mockOnTabChange}
      />
    )

    // Should not render the drawer
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders RoofIQ tab with no data message when roofiq is missing', () => {
    const property = createMockProperty()
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="roofiqq"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('No RoofIQ data available')).toBeInTheDocument()
  })

  it('renders SolarFit tab with no data message when solarfit is missing', () => {
    const property = createMockProperty()
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="solarfit"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('No SolarFit data available')).toBeInTheDocument()
  })

  it('renders DrivewayPro tab with no data message when drivewaypro is missing', () => {
    const property = createMockProperty()
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="drivewaypro"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('No DrivewayPro data available')).toBeInTheDocument()
  })

  it('renders PermitScope tab with no data message when permitscope is missing', () => {
    const property = createMockProperty()
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="permitscope"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('No PermitScope data available')).toBeInTheDocument()
  })

  it('renders RoofIQ data when available', () => {
    const property = createMockProperty({
      roofiq: {
        condition: 'good',
        confidence: 85,
        age_years: 10,
        material: 'asphalt',
        area_sqft: 2500,
        slope_degrees: 25,
        complexity: 'simple',
        cost_low: 8000,
        cost_high: 12000,
        imagery_date: '2024-01-01',
        analysis_date: '2024-01-02',
      },
    })
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="roofiqq"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('Roof Condition')).toBeInTheDocument()
  })

  it('renders SolarFit data when available', () => {
    const property = createMockProperty({
      solarfit: {
        score: 78,
        confidence: 92,
        annual_kwh_potential: 12000,
        panel_count: 30,
        panel_layout: { type: 'MultiPolygon', coordinates: [] },
        system_size_kw: 10,
        estimated_cost: 25000,
        annual_savings: 1800,
        roi_years: 13.9,
        shading_analysis: {
          spring: 0.85,
          summer: 0.75,
          fall: 0.90,
          winter: 0.70,
        },
        orientation: 'south',
        tilt_degrees: 30,
      },
    })
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="solarfit"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('Solar Score')).toBeInTheDocument()
  })

  it('renders DrivewayPro data when available', () => {
    const property = createMockProperty({
      drivewaypro: {
        condition: 'fair',
        confidence: 78,
        area_sqft: 1500,
        surface_type: 'asphalt',
        cracking_severity: 'moderate',
        sealing_recommended: true,
        estimated_cost_low: 3000,
        estimated_cost_high: 5000,
        imagery_date: '2024-01-01',
        analysis_date: '2024-01-02',
      },
    })
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="drivewaypro"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('Driveway Condition')).toBeInTheDocument()
  })

  it('renders PermitScope data when available', () => {
    const property = createMockProperty({
      permitscope: {
        recent_permits: [
          {
            id: 'permit-1',
            permit_number: 'BLD-2024-001',
            permit_type: 'Building',
            description: 'Roof replacement',
            issue_date: '2024-01-15',
            status: 'issued',
            estimated_cost: 15000,
            contractor: 'ABC Roofing',
          },
        ],
        total_permits: 5,
        last_permit_date: '2024-01-15',
        construction_activity_score: 65,
        confidence: 88,
      },
    })
    
    render(
      <PropertyDetailDrawer
        property={property}
        open={true}
        onOpenChange={mockOnOpenChange}
        activeTab="permitscope"
        onTabChange={mockOnTabChange}
      />
    )

    expect(screen.getByText('Permit Activity')).toBeInTheDocument()
  })
})
