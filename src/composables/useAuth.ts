import { ref, computed, onMounted } from 'vue'
import type { AuthResponse, AuthUser } from '../types/auth'
import { apiFetch, clearAuthToken, getAuthToken, setAuthToken } from '../utils/api'

/**
 * 用户登录状态管理
 */
export function useAuth() {
  const user = ref<AuthUser | null>(null)
  const loading = ref(false)
  const error = ref('')

  const isLoggedIn = computed(() => !!user.value)

  /**
   * 获取当前用户信息
   */
  async function fetchMe(): Promise<void> {
    if (!getAuthToken()) {
      user.value = null
      return
    }

    loading.value = true
    error.value = ''
    try {
      user.value = await apiFetch<AuthUser>('/api/auth/me')
    } catch {
      clearAuthToken()
      user.value = null
    } finally {
      loading.value = false
    }
  }

  /**
   * 用户登录
   */
  async function login(username: string, password: string): Promise<boolean> {
    loading.value = true
    error.value = ''
    try {
      const result = await apiFetch<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      })
      setAuthToken(result.token)
      user.value = result.user
      return true
    } catch (err) {
      error.value = err instanceof Error ? err.message : '登录失败'
      return false
    } finally {
      loading.value = false
    }
  }

  /**
   * 用户注册
   */
  async function register(username: string, password: string): Promise<boolean> {
    loading.value = true
    error.value = ''
    try {
      const result = await apiFetch<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      })
      setAuthToken(result.token)
      user.value = result.user
      return true
    } catch (err) {
      error.value = err instanceof Error ? err.message : '注册失败'
      return false
    } finally {
      loading.value = false
    }
  }

  /**
   * 退出登录
   */
  function logout(): void {
    clearAuthToken()
    user.value = null
    error.value = ''
  }

  onMounted(() => {
    void fetchMe()
  })

  return {
    user,
    loading,
    error,
    isLoggedIn,
    login,
    register,
    logout,
    fetchMe,
  }
}
