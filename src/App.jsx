import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { LanguageProvider } from '@/lib/i18n.jsx';
import AppLayout from '@/components/layout/AppLayout';
import Home from '@/pages/Home';
import Quiz from '@/pages/Quiz';
import Results from '@/pages/Results';
import History from '@/pages/History';
import Editor from '@/pages/Editor';
import SettingsPage from '@/pages/SettingsPage';
import FillBlankQuiz from '@/pages/FillBlankQuiz';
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
        <Route path="/fill-blank" element={<FillBlankQuiz />} />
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
          <MainApp />
        </Router>
        <Toaster />
        <SonnerToaster position="top-center" theme="dark" />
      </LanguageProvider>
    </QueryClientProvider>
  )
}

export default App