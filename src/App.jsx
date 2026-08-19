import { Suspense, lazy } from 'react'
import { Show, RedirectToSignIn } from '@clerk/react'
import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from '@/pages/PageNotFound';
import { LanguageProvider } from '@/lib/i18n.jsx';
import AppLayout from '@/components/layout/AppLayout';
import { isAuthEnabled } from '@/api/auth.js';

const Home = lazy(() => import('@/pages/Home'))
const Quiz = lazy(() => import('@/pages/Quiz'))
const Results = lazy(() => import('@/pages/Results'))
const History = lazy(() => import('@/pages/History'))
const Editor = lazy(() => import('@/pages/Editor'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))

// Guards /history for signed-in users. When Clerk is not configured the app
// runs in anonymous/local-first mode and the route stays accessible.
const RequireAuth = ({ children }) => {
  if (!isAuthEnabled()) return children
  return (
    <Show when="signed-in" fallback={<RedirectToSignIn fallbackRedirectUrl="/history" />}>
      {children}
    </Show>
  )
}

const MainApp = () => {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/results" element={<Results />} />
        <Route
          path="/history"
          element={
            <RequireAuth>
              <History />
            </RequireAuth>
          }
        />
        <Route path="/editor" element={<Editor />} />
        <Route path="/settings" element={<SettingsPage />} />

      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};
function App() {
  return (
    <QueryClientProvider client={queryClientInstance}>
      <LanguageProvider>
        <Router>
          <Suspense fallback={<div className="min-h-screen bg-background" />}>
            <MainApp />
          </Suspense>
        </Router>
        <Toaster />
        <SonnerToaster position="top-center" theme="dark" />
      </LanguageProvider>
    </QueryClientProvider>
  )
}

export default App
