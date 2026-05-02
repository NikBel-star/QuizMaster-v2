import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { Crosshair, Sparkles, History, PenTool, Layers } from 'lucide-react';
import { getQuestions, CATEGORIES } from '@/lib/quizData';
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
  const [category, setCategory] = useState('all');
  const [numQuestions, setNumQuestions] = useState(10);
  const [timer, setTimer] = useState(30);
  const [allowExternal, setAllowExternal] = useState(false);



  const handleStart = () => {
    const params = new URLSearchParams({
      difficulty,
      category,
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
              <Label className="text-sm font-medium">{t('category')}</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="bg-secondary border-border/60 h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allCategories')}</SelectItem>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {t(cat)}
                    </SelectItem>
                  ))}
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

        </div>
      </motion.div>
    </div>
  );
}