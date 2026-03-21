/**
 * Analytics React Query Hooks
 *
 * Custom hooks for managing analytics data with TanStack Query.
 */

import { useQuery } from '@tanstack/react-query'
import {
  getDashboardAnalytics,
  getPropertyTrends,
  getAlertMetrics,
  getAudienceHistory,
} from '@/lib/api/analytics'

/**
 * Get full dashboard analytics
 */
export function useDashboardAnalytics() {
  return useQuery({
    queryKey: ['dashboard-analytics'],
    queryFn: getDashboardAnalytics,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes
  })
}

/**
 * Get property trend data
 */
export function usePropertyTrends(timeRange: '7d' | '30d' | '90d' = '30d') {
  return useQuery({
    queryKey: ['property-trends', timeRange],
    queryFn: () => getPropertyTrends({ time_range: timeRange }),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Get alert delivery metrics
 */
export function useAlertMetrics() {
  return useQuery({
    queryKey: ['alert-metrics'],
    queryFn: getAlertMetrics,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Get audience size history
 */
export function useAudienceHistory() {
  return useQuery({
    queryKey: ['audience-history'],
    queryFn: getAudienceHistory,
    staleTime: 5 * 60 * 1000,
  })
}
