'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, LoginRequest, SignupRequest } from '@/types/user'
import { login, signup, refreshToken, getCurrentUser } from '@/lib/api/auth'
import { setAuthToken, clearAuthToken } from '@/lib/api/client'

interface UserStore {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null

  login: (email: string, password: string) => Promise<void>
  logout: () => void
  register: (data: SignupRequest) => Promise<void>
  refreshToken: () => Promise<void>
  clearError: () => void
  checkAuth: () => Promise<void>
}

// Helper to set auth cookie (for middleware)
function setAuthCookie(token: string): void {
  if (typeof window === 'undefined') return
  document.cookie = `auth_token=${token}; path=/; max-age=86400; SameSite=lax`
}

// Helper to clear auth cookie
function clearAuthCookie(): void {
  if (typeof window === 'undefined') return
  document.cookie = 'auth_token=; path=/; max-age=0'
}

export const useUserStore = create<UserStore>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null })
        try {
          const data: LoginRequest = { email, password }
          const response = await login(data)
          // Store token in sessionStorage for API client
          setAuthToken(response.token)
          // Set cookie for middleware
          setAuthCookie(response.token)
          set({
            user: response.user,
            token: response.token,
            isAuthenticated: true,
            isLoading: false,
          })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Login failed'
          set({ error: message, isLoading: false })
          throw error
        }
      },

      logout: () => {
        clearAuthToken()
        clearAuthCookie()
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          error: null,
        })
        if (typeof window !== 'undefined') {
          window.location.href = '/login'
        }
      },

      register: async (data: SignupRequest) => {
        set({ isLoading: true, error: null })
        try {
          const response = await signup(data)
          // Store token in sessionStorage for API client
          setAuthToken(response.token)
          // Set cookie for middleware
          setAuthCookie(response.token)
          set({
            user: response.user,
            token: response.token,
            isAuthenticated: true,
            isLoading: false,
          })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Registration failed'
          set({ error: message, isLoading: false })
          throw error
        }
      },

      refreshToken: async () => {
        try {
          const { token } = await refreshToken()
          setAuthToken(token)
          setAuthCookie(token)
          set({ token })
        } catch (error) {
          get().logout()
          throw error
        }
      },

      clearError: () => {
        set({ error: null })
      },

      checkAuth: async () => {
        const token = get().token
        if (!token) {
          set({ isAuthenticated: false })
          return
        }
        try {
          const user = await getCurrentUser()
          set({ user, isAuthenticated: true })
        } catch {
          clearAuthToken()
          clearAuthCookie()
          set({ user: null, token: null, isAuthenticated: false })
        }
      },
    }),
    {
      name: 'maptelli-auth',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)
