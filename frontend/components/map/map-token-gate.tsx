'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AlertTriangle, Key, ExternalLink } from 'lucide-react'

interface MapTokenGateProps {
  children: React.ReactNode
}

type GateState = 'loading' | 'ready' | 'unconfigured'

function getInitialState(): GateState {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  if (token && token.length > 0) {
    return 'ready'
  }
  return 'unconfigured'
}

export function MapTokenGate({ children }: MapTokenGateProps) {
  const [state] = useState<GateState>(getInitialState)

  if (state === 'loading') {
    return (
      <div className="flex items-center justify-center h-full">
        <Card className="w-96">
          <CardContent className="py-8">
            <div className="flex flex-col items-center gap-4">
              <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              <p className="text-muted-foreground">Checking map configuration...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (state === 'unconfigured') {
    return (
      <div className="flex items-center justify-center h-full">
        <Card className="w-[480px]">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-4 rounded-full bg-destructive/10 p-4 w-fit">
              <AlertTriangle className="h-10 w-10 text-destructive" />
            </div>
            <CardTitle className="text-2xl">Map Configuration Required</CardTitle>
            <CardDescription>
              To display the interactive map, you need to configure a Mapbox access token.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/50 p-4">
                <h4 className="font-semibold mb-2 flex items-center gap-2">
                  <Key className="h-4 w-4" />
                  Setup Instructions
                </h4>
                <ol className="text-sm space-y-2 list-decimal list-inside text-muted-foreground">
                  <li>Create a <code className="text-foreground bg-muted px-1 rounded">.env.local</code> file in the frontend directory</li>
                  <li>Add your Mapbox public token:
                    <code className="block mt-1 p-2 bg-muted rounded text-foreground">
                      NEXT_PUBLIC_MAPBOX_TOKEN=YOUR_MAPBOX_TOKEN_HERE
                    </code>
                  </li>
                  <li>Get a free token at <a href="https://mapbox.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">mapbox.com <ExternalLink className="h-3 w-3" /></a></li>
                  <li>Restart the development server</li>
                </ol>
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => window.location.href = '/dashboard'}>
                Go to Dashboard
              </Button>
              <Button className="flex-1" onClick={() => window.open('https://mapbox.com', '_blank')}>
                <ExternalLink className="mr-2 h-4 w-4" />
                Get Mapbox Token
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return <>{children}</>
}
