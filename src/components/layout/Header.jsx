import React from 'react';
import { Link } from 'react-router-dom';
import { Zap, Settings, Moon, Sun } from 'lucide-react';
import { Show, SignInButton, UserButton } from '@clerk/react';
import { useLanguage } from '@/lib/i18n.jsx';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/useTheme';
import { isAuthEnabled } from '@/api/auth.js';

const languages = [
  { code: 'en', label: 'EN' },
  { code: 'ka', label: 'KA' },
  { code: 'ru', label: 'RU' },
];

export default function Header() {
  const { lang, changeLang, t } = useLanguage();
  const { theme, update } = useTheme();
  const darkMode = theme.dark;
  const toggleDark = () => update({ dark: !darkMode });
  const authEnabled = isAuthEnabled();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/10 bg-transparent backdrop-blur-md">
      <div className="max-w-lg mx-auto flex h-14 items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center group-hover:bg-primary/30 transition-colors">
            <Zap className="w-4 h-4 text-primary" />
          </div>
          <span className="font-bold text-sm md:text-base tracking-tight">{t('appName')}</span>
        </Link>

        <div className="flex items-center gap-1 md:gap-2">
          <div className="flex items-center bg-secondary rounded-lg p-0.5">
            {languages.map((l) => (
              <button
                key={l.code}
                onClick={() => changeLang(l.code)}
                className={`px-2 py-1 text-xs font-semibold rounded-md transition-all ${
                  lang === l.code
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <Link to="/settings">
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
              <Settings className="w-4 h-4" />
            </Button>
          </Link>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            onClick={toggleDark}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>

          {authEnabled && (
            <>
              <Show when="signed-out">
                <SignInButton mode="modal">
                  <Button variant="ghost" size="sm" className="h-8 text-muted-foreground hover:text-foreground">
                    {t('signIn')}
                  </Button>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <UserButton />
              </Show>
            </>
          )}
        </div>
      </div>
    </header>
  );
}