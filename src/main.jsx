import React, { useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import { ClerkProvider, useAuth } from '@clerk/react'
import App from '@/App.jsx'
import { setAuthToken } from '@/api/auth.js'
import { refreshDomainsFromApi } from '@/lib/quizNodes.js'
import '@/index.css'

// Clerk is optional at runtime: without VITE_CLERK_PUBLISHABLE_KEY the app runs
// in anonymous/local-first mode (401-protected endpoints fall back to local
// state). With a key, this provider mounts Clerk and bridges its session token
// into the framework-agnostic `src/api/auth.js` store consumed by httpClient.
const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

// Keeps src/api/auth.js token store in sync with the active Clerk session.
// Attaches the current session JWT so /api/* requests send `Authorization: Bearer`.
const AuthBridge = () => {
  const { isLoaded, isSignedIn, getToken } = useAuth()

  useEffect(() => {
    if (!isLoaded) return
    let cancelled = false
    ;(async () => {
      try {
        const token = isSignedIn ? await getToken() : null
        if (!cancelled) setAuthToken(token || null)
      } catch (e) {
        if (!cancelled) setAuthToken(null)
      }
    })()
    return () => { cancelled = true }
  }, [isLoaded, isSignedIn, getToken])

  return null
}

const AuthProvider = ({ children }) => {
  if (!CLERK_PUBLISHABLE_KEY) return children
  return (
    <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
      <AuthBridge />
      {children}
    </ClerkProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <App />
  </AuthProvider>
)

// Phase 5.4: the domain list is a server-truth cache — refresh it at app boot.
// Fails silently to the current cache when the backend is unreachable.
refreshDomainsFromApi()