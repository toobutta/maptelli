'use client'

import { useState, useCallback, useRef } from 'react'

export interface Toast {
  id: string
  title?: string
  description?: string
  variant?: 'default' | 'destructive' | 'success' | 'warning'
  duration?: number
}

interface ToastOptions {
  title?: string
  description?: string
  variant?: Toast['variant']
  duration?: number
}

let toastCounter = 0

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismissRef = useRef<((id: string) => void) | undefined>(undefined)

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  dismissRef.current = dismiss

  const toast = useCallback(({ title, description, variant = 'default', duration = 5000 }: ToastOptions) => {
    const id = `toast-${++toastCounter}`
    
    setToasts((prev) => {
      const newToasts = [...prev, { id, title, description, variant, duration }]
      if (newToasts.length > 3) {
        return newToasts.slice(-3)
      }
      return newToasts
    })

    if (duration > 0) {
      setTimeout(() => {
        dismissRef.current?.(id)
      }, duration)
    }

    return { id }
  }, [])

  const dismissAll = useCallback(() => {
    setToasts([])
  }, [])

  return {
    toast,
    dismiss,
    dismissAll,
    toasts,
  }
}

export function toast(options: ToastOptions) {
  console.warn('Toast called outside of component context:', options)
}
