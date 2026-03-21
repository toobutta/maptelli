'use client'

import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useUserStore } from '@/lib/stores/user-store'
import type { LoginRequest, SignupRequest } from '@/types/user'
import { login, signup } from '@/lib/api/auth'

interface UseLoginOptions {
  onSuccess?: () => void
  onError?: (error: Error) => void
}

export function useLogin(options?: UseLoginOptions) {
  const router = useRouter()
  const loginStore = useUserStore()

  return useMutation({
    mutationFn: (data: LoginRequest) => login(data),
    onSuccess: async () => {
      await loginStore.refreshToken()
      await loginStore.checkAuth()
      options?.onSuccess?.()
      router.push('/dashboard')
    },
    onError: (error: Error) => {
      options?.onError?.(error)
    },
  })
}

interface UseSignupOptions {
  onSuccess?: () => void
  onError?: (error: Error) => void
}

export function useSignup(options?: UseSignupOptions) {
  const router = useRouter()
  const registerStore = useUserStore()

  return useMutation({
    mutationFn: (data: SignupRequest) => signup(data),
    onSuccess: async () => {
      await registerStore.refreshToken()
      await registerStore.checkAuth()
      options?.onSuccess?.()
      router.push('/dashboard')
    },
    onError: (error: Error) => {
      options?.onError?.(error)
    },
  })
}

export function useLogout() {
  const router = useRouter()
  const logoutStore = useUserStore()

  return () => {
    logoutStore.logout()
    router.push('/login')
  }
}

export function useCurrentUser() {
  return useUserStore((state) => state.user)
}

export function useIsAuthenticated() {
  return useUserStore((state) => state.isAuthenticated)
}
