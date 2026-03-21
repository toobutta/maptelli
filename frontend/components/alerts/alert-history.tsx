'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Clock,
  Zap,
  Calendar,
  Bell,
  CheckCircle,
  XCircle,
  AlertCircle,
} from 'lucide-react'

export interface Alert {
  id: string
  type: 'instant' | 'daily' | 'weekly' | 'monthly'
  status: 'delivered' | 'failed' | 'pending'
  sentAt: string
  recipient: string
  searchName: string
  matchCount: number
}

export interface AlertHistoryProps {
  alerts: Alert[]
  onAlertClick?: (alert: Alert) => void
  onRetry?: (alertId: string) => void
  isLoading?: boolean
}

const alertTypeIcons = {
  instant: Zap,
  daily: Clock,
  weekly: Calendar,
  monthly: Bell,
}

const alertTypeLabels = {
  instant: 'Instant',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
}

const statusConfig = {
  delivered: {
    icon: CheckCircle,
    variant: 'default' as const,
    className: 'bg-green-500/10 text-green-600 border-green-500/20',
  },
  failed: {
    icon: XCircle,
    variant: 'destructive' as const,
    className: 'bg-red-500/10 text-red-600 border-red-500/20',
  },
  pending: {
    icon: AlertCircle,
    variant: 'secondary' as const,
    className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
  },
}

interface AlertItemProps {
  alert: Alert
  onClick?: () => void
  onRetry?: () => void
}

function AlertItem({ alert, onRetry }: AlertItemProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  const TypeIcon = alertTypeIcons[alert.type]
  const status = statusConfig[alert.status]

  return (
    <div className="border rounded-lg overflow-hidden">
      <div
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-4 flex-1">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
            <TypeIcon className="h-5 w-5 text-primary" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium truncate">{alert.searchName}</span>
              <Badge
                variant="outline"
                className={`text-xs ${status.className}`}
              >
                {alert.status}
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
              <span>{alertTypeLabels[alert.type]}</span>
              <span>-</span>
              <span>{format(new Date(alert.sentAt), 'MMM d, yyyy h:mm a')}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="font-medium">{alert.matchCount} matches</div>
            <div className="text-sm text-muted-foreground">{alert.recipient}</div>
          </div>

          {isExpanded ? (
            <ChevronUp className="h-5 w-5 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4 pt-0 border-t bg-muted/30">
          <div className="pt-4 space-y-3">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Recipient:</span>
                <span className="ml-2 font-medium">{alert.recipient}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Alert ID:</span>
                <span className="ml-2 font-mono text-xs">{alert.id}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-sm text-muted-foreground">
                Status: {alert.status}
              </span>
              {alert.status === 'failed' && onRetry && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRetry()
                  }}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Retry
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function AlertHistory({
  alerts,
  onAlertClick,
  onRetry,
  isLoading = false,
}: AlertHistoryProps) {
  // Sort by sentAt descending (reverse chronological)
  const sortedAlerts = [...alerts].sort(
    (a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime()
  )

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Alert History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 rounded-lg bg-muted animate-pulse"
              />
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (alerts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Alert History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            No alerts sent yet
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Alert History</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {sortedAlerts.map((alert) => (
            <AlertItem
              key={alert.id}
              alert={alert}
              onClick={() => onAlertClick?.(alert)}
              onRetry={() => onRetry?.(alert.id)}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
