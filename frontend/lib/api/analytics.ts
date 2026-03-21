/**
 * Analytics API Client
 *
 * API functions for dashboard analytics and metrics.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'

export interface DashboardMetrics {
  properties: {
    total: number
    recent_week: number
    growth_rate: number
  }
  territories: {
    total: number
    total_properties: number
  }
  saved_searches: {
    total: number
    active_alerts: number
    alerts_sent_30d: number
  }
  google_ads: {
    total_audiences: number
    total_contacts: number
    connected: boolean
  }
  recent_activity: Array<{
    id: string
    name: string
    created_at: string
    new_matches: number
  }>
  generated_at: string
}

export interface PropertyTrendDataPoint {
  date: string
  properties: number
  territories: number
  searches: number
}

export interface AlertMetrics {
  delivered: number
  failed: number
  pending: number
  rate: number
}

export interface AudienceSizeDataPoint {
  date: string
  audience_id: string
  audience_name: string
  size: number
}

export interface AnalyticsDashboardResponse {
  metrics: DashboardMetrics
  property_trends: PropertyTrendDataPoint[]
  alert_metrics: AlertMetrics
  audience_history: AudienceSizeDataPoint[]
}

/**
 * Get dashboard analytics
 */
export async function getDashboardAnalytics(): Promise<AnalyticsDashboardResponse> {
  const response = await fetch(`${API_BASE}/analytics/dashboard`)

  if (!response.ok) {
    throw new Error('Failed to fetch dashboard analytics')
  }

  return response.json()
}

/**
 * Get property trend data
 */
export async function getPropertyTrends(params: {
  time_range: '7d' | '30d' | '90d'
}): Promise<PropertyTrendDataPoint[]> {
  const searchParams = new URLSearchParams()
  searchParams.set('time_range', params.time_range)

  const response = await fetch(
    `${API_BASE}/analytics/property-trends?${searchParams.toString()}`
  )

  if (!response.ok) {
    throw new Error('Failed to fetch property trends')
  }

  return response.json()
}

/**
 * Get alert delivery metrics
 */
export async function getAlertMetrics(): Promise<AlertMetrics> {
  const response = await fetch(`${API_BASE}/analytics/alert-metrics`)

  if (!response.ok) {
    throw new Error('Failed to fetch alert metrics')
  }

  return response.json()
}

/**
 * Get audience size history
 */
export async function getAudienceHistory(): Promise<AudienceSizeDataPoint[]> {
  const response = await fetch(`${API_BASE}/analytics/audience-history`)

  if (!response.ok) {
    throw new Error('Failed to fetch audience history')
  }

  return response.json()
}
