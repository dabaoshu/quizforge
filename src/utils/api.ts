import type { ApiErrorResponse } from '../types/auth'

const TOKEN_KEY = 'ai_quiz_auth_token'

/**
 * 读取本地 token
 */
export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

/**
 * 保存 token
 */
export function setAuthToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

/**
 * 清除 token
 */
export function clearAuthToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

/**
 * 带鉴权的 fetch 封装
 */
export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json')
  }

  const token = getAuthToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(url, { ...options, headers })
  const data = (await response.json().catch(() => ({}))) as T & ApiErrorResponse

  if (!response.ok) {
    throw new Error(data.message || `请求失败 (${response.status})`)
  }

  return data
}
