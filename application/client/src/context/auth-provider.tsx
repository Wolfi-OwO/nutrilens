import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { OfflineScreen } from '@/components/offline-screen'
import { clearMealDraft } from '@/lib/meal-draft'
import type { ReactNode } from 'react'
import { AuthContext } from '@/context/auth-context'
import { api, ApiError } from '@/lib/api-client'
import { signInWithPasskey } from '@/lib/passkeys'
import { derivePasswordProof, withPasswordProof } from '@/lib/password-proof'
import type { PublicUser } from '@/types/api'

// Written on sign-out so the other open tabs drop what they are still showing.
const SIGNED_OUT_KEY = 'nutrilens:signed-out'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isUnreachable, setIsUnreachable] = useState(false)
  const queryClient = useQueryClient()

  useEffect(() => {
    // The HttpOnly cookie is invisible to script, so the only way to know whether
    // there is a session is to ask; a 401 just means signed out.
    api
      .get<PublicUser>('/users/me')
      .then(setUser)
      .catch((error: unknown) => {
        setUser(null)
        // Only an answer from the server means "signed out"; no answer at all means offline.
        setIsUnreachable(!(error instanceof ApiError))
      })
      .finally(() => {
        setIsLoading(false)
      })
  }, [])

  const forget = useCallback(() => {
    setUser(null)
    // Another account signing in on this tab must not see the last one's cached meals.
    queryClient.clear()
    clearMealDraft()
  }, [queryClient])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SIGNED_OUT_KEY) forget()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [forget])

  const login = useCallback(async (email: string, password: string, code?: string) => {
    const result = await withPasswordProof(email, password, (fields) =>
      api.post<{ user: PublicUser }>('/auth/login', { email, ...fields, ...(code ? { code } : {}) }),
    )
    setUser(result.user)
  }, [])

  const loginWithPasskey = useCallback(async () => {
    setUser(await signInWithPasskey())
  }, [])

  const register = useCallback(
    async (email: string, password: string, displayName: string) => {
      await api.post<PublicUser>('/users', {
        email,
        password: await derivePasswordProof(email, password),
        displayName,
      })
      await login(email, password)
    },
    [login],
  )

  const logout = useCallback(() => {
    forget()
    try {
      localStorage.setItem(SIGNED_OUT_KEY, String(Date.now()))
    } catch {
      /* storage blocked: the other tabs notice on their next request */
    }
    // Only the server can clear an HttpOnly cookie; a failed call leaves the
    // cookie until it expires, but the UI is already signed out.
    void api.post('/auth/logout').catch(() => undefined)
  }, [forget])

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, loginWithPasskey, logout, setUser }}>
      {isUnreachable ? <OfflineScreen /> : children}
    </AuthContext.Provider>
  )
}
