import { apiClient } from './client'
import type { LoginRequest, SignupRequest, AuthResponse, User } from '@/types/user'

export async function login(data: LoginRequest): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/api/v1/auth/login', data)
  return response.data
}

export async function signup(data: SignupRequest): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/api/v1/auth/signup', data)
  return response.data
}

export async function refreshToken(): Promise<{ token: string }> {
  const response = await apiClient.post<{ token: string }>('/api/v1/auth/refresh')
  return response.data
}

export async function getCurrentUser(): Promise<User> {
  const response = await apiClient.get<User>('/api/v1/users/me')
  return response.data
}
