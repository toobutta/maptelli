'use client'

import { Bell, User } from "lucide-react"
import { Logo } from "./logo"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { AISearchBar } from "@/components/search/ai-search-bar"
import type { PropertyFilters } from "@/types/property"

export function TopNav() {
  const handleSearch = (query: string, filters: PropertyFilters) => {
    console.log('Search:', query, filters)
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center gap-4 px-6">
        <Logo />

        <div className="flex flex-1 items-center gap-4">
          <AISearchBar
            onSearch={handleSearch}
            className="w-full max-w-xl"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="h-5 w-5" />
            <Badge
              variant="destructive"
              className="absolute -right-1 -top-1 h-5 w-5 rounded-full p-0 text-xs"
            >
              3
            </Badge>
          </Button>

          <Button variant="ghost" size="icon">
            <Avatar className="h-8 w-8">
              <AvatarImage src="" alt="User" />
              <AvatarFallback>
                <User className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
          </Button>
        </div>
      </div>
    </header>
  )
}
