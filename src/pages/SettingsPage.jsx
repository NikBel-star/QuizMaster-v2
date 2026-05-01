import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Globe } from 'lucide-react';
import { motion } from 'framer-motion';
import ThemeCustomizer from '@/components/settings/ThemeCustomizer';

export default function SettingsPage() {
  const { t, lang, changeLang } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-bold">{t('settings')}</h1>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        {/* Language */}
        <div className="bg-card border border-border/60 rounded-2xl p-6 shadow-xl">
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Globe className="w-4 h-4" />
              Language / ენა / Язык
            </Label>
            <Select value={lang} onValueChange={changeLang}>
              <SelectTrigger className="bg-secondary border-border/60 h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="ka">ქართული</SelectItem>
                <SelectItem value="ru">Русский</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Theme Customizer */}
        <div className="bg-card border border-border/60 rounded-2xl p-6 shadow-xl">
          <h2 className="text-sm font-semibold mb-5 text-muted-foreground uppercase tracking-wider">Appearance</h2>
          <ThemeCustomizer />
        </div>
      </motion.div>
    </div>
  );
}