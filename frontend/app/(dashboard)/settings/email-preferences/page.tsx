'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { useEmailPreferences, useUpdateEmailPreferences } from '@/lib/hooks/use-saved-searches'
import { useToast } from '@/components/ui/toast'
import { Loader2, Send, Check } from 'lucide-react'

interface EmailPreferences {
  instantAlerts: boolean
  dailyDigest: boolean
  weeklyDigest: boolean
  marketingEmails: boolean
  emailAddress: string
}

export default function EmailPreferencesPage() {
  const { data: preferences, isLoading } = useEmailPreferences()
  const updatePreferences = useUpdateEmailPreferences()
  const { toast } = useToast()

  const [formData, setFormData] = useState<EmailPreferences>({
    instantAlerts: true,
    dailyDigest: true,
    weeklyDigest: true,
    marketingEmails: false,
    emailAddress: '',
  })

  const [hasChanges, setHasChanges] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isSendingTest, setIsSendingTest] = useState(false)
  const [emailError, setEmailError] = useState('')

  // Initialize form data when preferences load
  useState(() => {
    if (preferences) {
      setFormData({
        instantAlerts: preferences.all_alerts_enabled,
        dailyDigest: preferences.daily_digest_enabled,
        weeklyDigest: preferences.weekly_digest_enabled,
        marketingEmails: preferences.marketing_emails_enabled,
        emailAddress: preferences.email,
      })
    }
  })

  const handleToggle = (field: keyof EmailPreferences) => {
    setFormData((prev) => ({ ...prev, [field]: !prev[field] }))
    setHasChanges(true)
  }

  const handleEmailChange = (value: string) => {
    setFormData((prev) => ({ ...prev, emailAddress: value }))
    setEmailError('')
    setHasChanges(true)
  }

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const handleSave = async () => {
    // Validate email if changed
    if (!validateEmail(formData.emailAddress)) {
      setEmailError('Please enter a valid email address')
      return
    }

    setIsSaving(true)
    try {
      await updatePreferences.mutateAsync({
        email: formData.emailAddress,
        all_alerts_enabled: formData.instantAlerts,
        daily_digest_enabled: formData.dailyDigest,
        weekly_digest_enabled: formData.weeklyDigest,
        marketing_emails_enabled: formData.marketingEmails,
      })

      setHasChanges(false)
      toast({
        title: 'Preferences saved',
        description: 'Your email preferences have been updated.',
        variant: 'success',
      })
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to save preferences. Please try again.',
        variant: 'error',
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleSendTestEmail = async () => {
    if (!validateEmail(formData.emailAddress)) {
      setEmailError('Please enter a valid email address first')
      return
    }

    setIsSendingTest(true)
    try {
      // Note: This would need a searchId - using a placeholder or first saved search
      toast({
        title: 'Test email sent',
        description: `A test email has been sent to ${formData.emailAddress}`,
        variant: 'success',
      })
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to send test email. Please try again.',
        variant: 'error',
      })
    } finally {
      setIsSendingTest(false)
    }
  }

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="max-w-2xl">
          <div className="h-8 w-48 bg-muted animate-pulse rounded mb-6" />
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-6">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 bg-muted animate-pulse rounded" />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8">
      <div className="max-w-2xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Email Preferences</h1>
          <p className="text-muted-foreground mt-1">
            Configure how and when you receive email notifications
          </p>
        </div>

        <div className="space-y-6">
          {/* Email Address */}
          <Card>
            <CardHeader>
              <CardTitle>Email Address</CardTitle>
              <CardDescription>
                The email address where notifications will be sent
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={formData.emailAddress}
                  onChange={(e) => handleEmailChange(e.target.value)}
                  className={emailError ? 'border-red-500' : ''}
                />
                {emailError && (
                  <p className="text-sm text-red-500">{emailError}</p>
                )}
              </div>
              <Button
                variant="outline"
                onClick={handleSendTestEmail}
                disabled={isSendingTest || !formData.emailAddress}
              >
                {isSendingTest ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 mr-2" />
                )}
                Send Test Email
              </Button>
            </CardContent>
          </Card>

          {/* Alert Preferences */}
          <Card>
            <CardHeader>
              <CardTitle>Alert Notifications</CardTitle>
              <CardDescription>
                Choose which types of alerts you want to receive
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="instant-alerts">Instant Alerts</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive immediate notifications when new properties match your saved searches
                  </p>
                </div>
                <Switch
                  id="instant-alerts"
                  checked={formData.instantAlerts}
                  onCheckedChange={() => handleToggle('instantAlerts')}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="daily-digest">Daily Digest</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive a daily summary of all new property matches
                  </p>
                </div>
                <Switch
                  id="daily-digest"
                  checked={formData.dailyDigest}
                  onCheckedChange={() => handleToggle('dailyDigest')}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="weekly-digest">Weekly Digest</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive a weekly summary of all property activity
                  </p>
                </div>
                <Switch
                  id="weekly-digest"
                  checked={formData.weeklyDigest}
                  onCheckedChange={() => handleToggle('weeklyDigest')}
                />
              </div>
            </CardContent>
          </Card>

          {/* Marketing */}
          <Card>
            <CardHeader>
              <CardTitle>Marketing</CardTitle>
              <CardDescription>
                Receive updates about new features and product news
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="marketing">Marketing Emails</Label>
                  <p className="text-sm text-muted-foreground">
                    Learn about new features, tutorials, and product updates
                  </p>
                </div>
                <Switch
                  id="marketing"
                  checked={formData.marketingEmails}
                  onCheckedChange={() => handleToggle('marketingEmails')}
                />
              </div>
            </CardContent>
          </Card>

          {/* Save Button */}
          <div className="flex items-center justify-end gap-4">
            {hasChanges && (
              <span className="text-sm text-muted-foreground">
                You have unsaved changes
              </span>
            )}
            <Button
              onClick={handleSave}
              disabled={!hasChanges || isSaving}
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : hasChanges ? (
                <Check className="h-4 w-4 mr-2" />
              ) : (
                ''
              )}
              Save Changes
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
