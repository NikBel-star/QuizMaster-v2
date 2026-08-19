import { Suspense, lazy } from 'react'
import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from '@/pages/PageNotFound';
import { LanguageProvider } from '@/lib/i18n.jsx';
import AppLayout from '@/components/layout/AppLayout';

const Home = lazy(() => import('@/pages/Home'))
const Quiz = lazy(() => import('@/pages/Quiz'))
const Results = lazy(() => import('@/pages/Results'))
const History = lazy(() => import('@/pages/History'))
const Editor = lazy(() => import('@/pages/Editor'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))

const MainApp = () => {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/results" element={<Results />} />
        <Route path="/history" element={<History />} />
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
