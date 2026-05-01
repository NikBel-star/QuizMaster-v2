import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { Crosshair, Sparkles, History, PenTool, Code2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { motion } from 'framer-motion';

export default function Home() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [difficulty, setDifficulty] = useState('beginner');
  const [numQuestions, setNumQuestions] = useState(10);
  const [timer, setTimer] = useState(30);
  const [allowExternal, setAllowExternal] = useState(false);

  const handleStartFillBlank = () => {
    const params = new URLSearchParams({
      difficulty,
      count: Math.min(numQuestions, 5),
      timer: 60,
    });
    navigate(`/fill-blank?${params.toString()}`);
  };

  const handleStart = () => {
    const params = new URLSearchParams({
      difficulty,
      count: numQuestions,
      timer,
      external: allowExternal,
    });
    navigate(`/quiz?${params.toString()}`);
  };

  return (
    <div className="flex items-center justify-center px-4 py-8 md:py-16">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-lg"
      >
        <div className="bg-card border border-border/60 rounded-2xl p-6 md:p-10 shadow-2xl shadow-primary/5">
          <div className="flex justify-center mb-6">
            <div className="relative">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                <Crosshair className="w-8 h-8 text-primary" />
              </div>
              <Sparkles className="w-5 h-5 text-primary absolute -top-1 -right-1 animate-pulse" />
            </div>
          </div>

          <h1 className="text-2xl md:text-3xl font-bold text-center mb-2">{t('title')}</h1>
          <p className="text-muted-foreground text-center text-sm mb-8">{t('subtitle')}</p>

          <div className="space-y-6">
            <div className="space-y-2">
              <Label className="text-sm font-medium">{t('difficulty')}</Label>
              <Select value={difficulty} onValueChange={setDifficulty}>
                <SelectTrigger className="bg-secondary border-border/60 h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">{t('beginner')}</SelectItem>
                  <SelectItem value="intermediate">{t('intermediate')}</SelectItem>
                  <SelectItem value="advanced">{t('advanced')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">{t('numQuestions')}</Label>
              <Select value={String(numQuestions)} onValueChange={(v) => setNumQuestions(Number(v))}>
                <SelectTrigger className="bg-secondary border-border/60 h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[5, 10, 15, 20].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} {t('questions')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-medium">{t('timer')}</Label>
              <Slider
                value={[timer]}
                onValueChange={([v]) => setTimer(v)}
                min={10}
                max={60}
                step={5}
                className="py-1"
              />
              <p className="text-xs text-muted-foreground">{timer}{t('sec')}</p>
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">{t('allowExternal')}</Label>
              <Switch checked={allowExternal} onCheckedChange={setAllowExternal} />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mt-8">
            <Button
              onClick={handleStart}
              className="flex-1 h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2"
            >
              <Sparkles className="w-4 h-4" />
              {t('startQuiz')}
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate('/history')}
              className="flex-1 h-11 gap-2"
            >
              <History className="w-4 h-4" />
              {t('viewHistory')}
            </Button>
          </div>

          <div className="flex justify-center mt-4">
            <Button
              variant="ghost"
              onClick={() => navigate('/editor')}
              className="text-muted-foreground hover:text-foreground gap-2"
            >
              <PenTool className="w-4 h-4" />
              {t('createQuiz')}
            </Button>
          </div>

          {/* Fill in the Blanks Mode */}
          <div className="mt-6 pt-5 border-t border-border/40">
            <p className="text-xs text-muted-foreground text-center mb-3 uppercase tracking-wider font-medium">New Mode</p>
            <button
              onClick={handleStartFillBlank}
              className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-violet-500/30 bg-violet-500/5 hover:bg-violet-500/10 hover:border-violet-500/60 transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center shrink-0 group-hover:bg-violet-500/30 transition-colors">
                <Code2 className="w-5 h-5 text-violet-400" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-violet-300 group-hover:text-violet-200 transition-colors">Fill in the Blanks</p>
                <p className="text-xs text-muted-foreground mt-0.5">Complete code by selecting the right words</p>
              </div>
              <Sparkles className="w-4 h-4 text-violet-400 ml-auto opacity-60 group-hover:opacity-100 transition-opacity" />
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}