import axios, { AxiosError } from 'axios'

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Token storage key
const TOKEN_KEY = 'maptelli-auth'

// Get token from sessionStorage (secure - not persisted across tabs)
function getToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const stored = sessionStorage.getItem(TOKEN_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      return parsed.token || null
    }
  } catch {
    // Ignore parse errors
  }
  return null
}

// Set token in sessionStorage
export function setAuthToken(token: string): void {
  if (typeof window !== 'undefined') {
    try {
      const current = sessionStorage.getItem(TOKEN_KEY)
      const parsed = current ? JSON.parse(current) : {}
      sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ ...parsed, token }))
    } catch {
      // Ignore storage errors
    }
  }
}

// Remove token from sessionStorage
export function clearAuthToken(): void {
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem(TOKEN_KEY)
  }
}

// Request interceptor for authentication
apiClient.interceptors.request.use(
  (config) => {
    // Add auth token from sessionStorage
    const token = getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status

    if (status === 401) {
      // Unauthorized - clear token and redirect to login
      if (typeof window !== 'undefined') {
        clearAuthToken()
        window.location.href = '/login'
      }
    }

    if (status === 403) {
      // Forbidden
      console.error('Access forbidden:', error.response?.data)
    }

    if (status && status >= 500) {
      // Server error
      console.error('Server error:', error.response?.data)
    }

    return Promise.reject(error)
  }
)

// Helper function to handle API errors
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined
    return data?.message || error.message || 'An error occurred'
  }
  if (error instanceof Error) {
    return error.message
  }
  return 'An unknown error occurred'
}
