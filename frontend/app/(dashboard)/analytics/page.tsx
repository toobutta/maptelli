'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  MapPin,
  Users,
  Bell,
  Target,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  XCircle,
  Clock,
} from 'lucide-react'
import { format } from 'date-fns'
import {
  type PropertyTrendDataPoint,
  type AlertMetrics,
  type AudienceSizeDataPoint,
} from '@/lib/api/analytics'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'

async function fetchAnalytics() {
  const response = await fetch(`${API_BASE}/analytics/dashboard`)
  if (!response.ok) throw new Error('Failed to fetch analytics')
  return response.json()
}

async function fetchPropertyTrends(timeRange: string) {
  const response = await fetch(
    `${API_BASE}/analytics/property-trends?time_range=${timeRange}`
  )
  if (!response.ok) throw new Error('Failed to fetch property trends')
  return response.json()
}

async function fetchAlertMetrics() {
  const response = await fetch(`${API_BASE}/analytics/alert-metrics`)
  if (!response.ok) throw new Error('Failed to fetch alert metrics')
  return response.json()
}

async function fetchAudienceHistory() {
  const response = await fetch(`${API_BASE}/analytics/audience-history`)
  if (!response.ok) throw new Error('Failed to fetch audience history')
  return response.json()
}

type TimeRange = '7d' | '30d' | '90d'

interface KpiCardProps {
  title: string
  value: string | number
  subtitle?: string
  trend?: {
    value: number
    isPositive: boolean
  }
  icon: React.ElementType
  iconColor?: string
}

function KpiCard({ title, value, subtitle, trend, icon: Icon, iconColor = 'text-primary' }: KpiCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${iconColor}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{typeof value === 'number' ? value.toLocaleString() : value}</div>
        {subtitle && (
          <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
        )}
        {trend && (
          <div className={`flex items-center gap-1 text-xs mt-1 ${trend.isPositive ? 'text-green-600' : 'text-red-600'}`}>
            {trend.isPositive ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            <span>{trend.isPositive ? '+' : ''}{trend.value}%</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

interface AlertMetricsPanelProps {
  metrics: AlertMetrics | null
  isLoading: boolean
}

function AlertMetricsPanel({ metrics, isLoading }: AlertMetricsPanelProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Alert Delivery Metrics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!metrics) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Alert Delivery Metrics</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">No alert data available</p>
        </CardContent>
      </Card>
    )
  }

  const deliveryRate = metrics.delivered + metrics.failed > 0
    ? ((metrics.delivered / (metrics.delivered + metrics.failed)) * 100).toFixed(1)
    : '0'

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Alert Delivery Metrics</CardTitle>
        <CardDescription>Email alert performance (30 days)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <div className="flex flex-col items-center p-3 rounded-lg bg-green-50 dark:bg-green-950">
            <CheckCircle className="h-5 w-5 text-green-600 mb-1" />
            <span className="text-xl font-bold">{metrics.delivered}</span>
            <span className="text-xs text-muted-foreground">Delivered</span>
          </div>
          <div className="flex flex-col items-center p-3 rounded-lg bg-red-50 dark:bg-red-950">
            <XCircle className="h-5 w-5 text-red-600 mb-1" />
            <span className="text-xl font-bold">{metrics.failed}</span>
            <span className="text-xs text-muted-foreground">Failed</span>
          </div>
          <div className="flex flex-col items-center p-3 rounded-lg bg-yellow-50 dark:bg-yellow-950">
            <Clock className="h-5 w-5 text-yellow-600 mb-1" />
            <span className="text-xl font-bold">{metrics.pending}</span>
            <span className="text-xs text-muted-foreground">Pending</span>
          </div>
        </div>

        <div className="pt-2 border-t">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Delivery Rate</span>
            <Badge variant="outline" className={metrics.rate >= 95 ? 'border-green-500 text-green-600' : 'border-yellow-500 text-yellow-600'}>
              {deliveryRate}%
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

interface PropertyTrendChartProps {
  data: PropertyTrendDataPoint[]
  isLoading: boolean
  timeRange: TimeRange
  onTimeRangeChange: (range: TimeRange) => void
}

function PropertyTrendChart({ data, isLoading, timeRange, onTimeRangeChange }: PropertyTrendChartProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">Property Count Trend</CardTitle>
            <CardDescription>Properties added over time</CardDescription>
          </div>
          <div className="flex gap-1">
            {(['7d', '30d', '90d'] as TimeRange[]).map((range) => (
              <button
                key={range}
                onClick={() => onTimeRangeChange(range)}
                className={`px-3 py-1 text-xs rounded-md transition-colors ${
                  timeRange === range
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted hover:bg-muted/80'
                }`}
              >
                {range === '7d' ? '7 Days' : range === '30d' ? '30 Days' : '90 Days'}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : data.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-muted-foreground">
            No trend data available
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => format(new Date(value), 'MMM d')}
                className="text-xs"
              />
              <YAxis className="text-xs" />
              <Tooltip
                labelFormatter={(value) => format(new Date(value), 'MMM d, yyyy')}
                contentStyle={{
                  backgroundColor: 'var(--background)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="properties"
                stroke="var(--chart-primary, #16a34a)"
                strokeWidth={2}
                dot={false}
                name="Properties"
              />
              <Line
                type="monotone"
                dataKey="territories"
                stroke="var(--chart-secondary, #3b82f6)"
                strokeWidth={2}
                dot={false}
                name="Territories"
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}

interface AudienceHistoryChartProps {
  data: AudienceSizeDataPoint[]
  isLoading: boolean
}

function AudienceHistoryChart({ data, isLoading }: AudienceHistoryChartProps) {
  // Group by audience
  const audiences = [...new Set(data.map((d) => d.audience_name))]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Google Ads Audience Size History</CardTitle>
        <CardDescription>Contact count over time by audience</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : data.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-muted-foreground">
            No audience data available
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => format(new Date(value), 'MMM d')}
                className="text-xs"
              />
              <YAxis className="text-xs" />
              <Tooltip
                labelFormatter={(value) => format(new Date(value), 'MMM d, yyyy')}
                contentStyle={{
                  backgroundColor: 'var(--background)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                }}
              />
              <Legend />
              {audiences.map((audience, index) => (
                <Area
                  key={audience}
                  type="monotone"
                  dataKey="size"
                  stroke={['var(--chart-primary)', 'var(--chart-secondary)', 'var(--chart-accent)'][index % 3]}
                  fill={['var(--chart-primary)', 'var(--chart-secondary)', 'var(--chart-accent)'][index % 3]}
                  fillOpacity={0.1}
                  name={audience}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState<TimeRange>('30d')

  const { data: dashboardData, isLoading: isDashboardLoading } = useQuery({
    queryKey: ['analytics-dashboard'],
    queryFn: fetchAnalytics,
  })

  const { data: trendData, isLoading: isTrendLoading } = useQuery({
    queryKey: ['analytics-property-trends', timeRange],
    queryFn: () => fetchPropertyTrends(timeRange),
  })

  const { data: alertMetricsData, isLoading: isAlertMetricsLoading } = useQuery({
    queryKey: ['analytics-alert-metrics'],
    queryFn: fetchAlertMetrics,
  })

  const { data: audienceHistoryData, isLoading: isAudienceHistoryLoading } = useQuery({
    queryKey: ['analytics-audience-history'],
    queryFn: fetchAudienceHistory,
  })

  const isLoading = isDashboardLoading

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="mb-8">
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader><Skeleton className="h-4 w-24" /></CardHeader>
              <CardContent><Skeleton className="h-8 w-16" /></CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    )
  }

  const metrics = dashboardData?.metrics

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Analytics Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Platform-wide metrics and insights
        </p>
      </div>

      {/* KPI Cards Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <KpiCard
          title="Properties"
          value={metrics?.properties?.total || 0}
          subtitle="Total analyzed"
          trend={
            metrics?.properties?.growth_rate
              ? { value: metrics.properties.growth_rate, isPositive: metrics.properties.growth_rate >= 0 }
              : undefined
          }
          icon={MapPin}
          iconColor="text-primary"
        />
        <KpiCard
          title="Territories"
          value={metrics?.territories?.total || 0}
          subtitle={`${metrics?.territories?.total_properties?.toLocaleString() || 0} properties`}
          icon={Users}
          iconColor="text-blue-500"
        />
        <KpiCard
          title="Saved Searches"
          value={metrics?.saved_searches?.total || 0}
          subtitle={`${metrics?.saved_searches?.active_alerts || 0} with alerts`}
          icon={Bell}
          iconColor="text-amber-500"
        />
        <KpiCard
          title="Audiences"
          value={metrics?.google_ads?.total_audiences || 0}
          subtitle={`${metrics?.google_ads?.total_contacts?.toLocaleString() || 0} contacts`}
          icon={Target}
          iconColor="text-purple-500"
        />
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2 mb-6">
        <PropertyTrendChart
          data={trendData || []}
          isLoading={isTrendLoading}
          timeRange={timeRange}
          onTimeRangeChange={setTimeRange}
        />
        <AlertMetricsPanel
          metrics={alertMetricsData || null}
          isLoading={isAlertMetricsLoading}
        />
      </div>

      {/* Audience History */}
      <AudienceHistoryChart
        data={audienceHistoryData || []}
        isLoading={isAudienceHistoryLoading}
      />

      {/* Last Updated */}
      {dashboardData?.generated_at && (
        <div className="mt-6 text-xs text-muted-foreground text-center">
          Last updated: {format(new Date(dashboardData.generated_at), 'h:mm a')}
        </div>
      )}
    </div>
  )
}
