import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { Crosshair, Sparkles, History, PenTool } from 'lucide-react';
import { getCategoryQuestionCounts, getQuestionPoolCount } from '@/lib/quizData';
import { ensureQuizNodeDefaults, getActiveQuizNodeSlug, setActiveQuizNodeSlug, refreshDomainsFromApi } from '@/lib/quizNodes';
import { getCategories } from '@/api/categories';
import { isAuthEnabled, isSignedIn } from '@/api/auth';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

// Snap a number to the nearest multiple of 3 (minimum 3).
const snapToMultipleOf3 = (n) => {
  if (n < 3) return 3;
  return Math.round(n / 3) * 3;
};

// Multiples of 3 up to 45 for the question count dropdown.
const MULTIPLES_OF_3 = [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45];

export default function Home() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [difficulty, setDifficulty] = useState('beginner');
  const [category, setCategory] = useState('all');
  const [numQuestions, setNumQuestions] = useState(9);
  const [timer, setTimer] = useState(30);
  const [allowExternal, setAllowExternal] = useState(false);
  const [contentSource, setContentSource] = useState('hybrid');
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [categoryCounts, setCategoryCounts] = useState(() =>
    Object.fromEntries([])
  );
  const [categories, setCategories] = useState([]);
  const [nodes, setNodes] = useState([]);
  const [activeNodeSlug, setActiveNodeSlugState] = useState('javascript');

  const authReady = isAuthEnabled() && isSignedIn();

  const totalByDifficulty = useMemo(
    () => Object.values(categoryCounts).reduce((sum, n) => sum + n, 0),
    [categoryCounts]
  );

  useEffect(() => {
    const initialized = ensureQuizNodeDefaults();
    setNodes(initialized);
    setActiveNodeSlugState(getActiveQuizNodeSlug());
    // Server-truth domain cache refresh (Phase 5.4); cache fallback on failure.
    refreshDomainsFromApi().then((refreshed) => {
      setNodes(refreshed);
      setActiveNodeSlugState(getActiveQuizNodeSlug());
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadCategories = async () => {
      const list = await getCategories(activeNodeSlug);
      if (cancelled) return;
      setCategories(list);
      if (category !== 'all' && !list.some((cat) => cat.slug === category)) {
        setCategory('all');
      }
    };
    loadCategories();
    return () => { cancelled = true; };
  }, [activeNodeSlug, category]);

  useEffect(() => {
    let cancelled = false;

    const loadCounts = async () => {
      const counts = await getCategoryQuestionCounts(difficulty, activeNodeSlug, contentSource);
      if (!cancelled) {
        setCategoryCounts(counts);
      }
    };

    loadCounts();
    return () => {
      cancelled = true;
    };
  }, [difficulty, activeNodeSlug, contentSource]);

  useEffect(() => {
    let cancelled = false;

    const loadTotal = async () => {
      const total = await getQuestionPoolCount(difficulty, category, activeNodeSlug, contentSource);
      if (cancelled) return;

      setTotalQuestions(total);
      setNumQuestions((prev) => {
        if (total <= 0) return 0;
        if (prev <= 0) return Math.min(9, total);
        return Math.min(prev, total);
      });
    };

    loadTotal();
    return () => {
      cancelled = true;
    };
  }, [difficulty, category, activeNodeSlug, contentSource]);

  const questionOptions = useMemo(() => {
    if (totalQuestions <= 0) return [0];

    const baseOptions = MULTIPLES_OF_3.filter((n) => n <= totalQuestions);
    if (baseOptions.length === 0) return [totalQuestions];
    if (baseOptions[baseOptions.length - 1] !== totalQuestions) {
      return [...baseOptions, totalQuestions];
    }

    return baseOptions;
  }, [totalQuestions]);

  const handleNumQuestionsChange = (value) => {
    const raw = Number(value);
    const snapped = snapToMultipleOf3(raw);
    if (snapped !== raw) {
      toast.info(`Rounded to ${snapped} (multiple of 3)`);
    }
    setNumQuestions(snapped);
  };

  const handleStart = () => {
    if (totalQuestions <= 0) return;

    const resolvedNode = setActiveQuizNodeSlug(activeNodeSlug);
    const params = new URLSearchParams({
      level: difficulty,
      categorySlug: category,
      count: numQuestions,
      timer,
      external: allowExternal,
      domainSlug: resolvedNode,
      source: authReady ? contentSource : 'free',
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
              <Label className="text-sm font-medium">Domain</Label>
              <Select
                value={activeNodeSlug}
                onValueChange={(value) => {
                  setActiveNodeSlugState(value);
                  setActiveQuizNodeSlug(value);
                }}
              >
                <SelectTrigger className="bg-secondary border-border/60 h-11">
                  <SelectValue placeholder="Select domain" />
                </SelectTrigger>
                <SelectContent>
                  {nodes.map((node) => (
                    <SelectItem key={node.slug} value={node.slug}>
                      {node.label} ({node.slug})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Content source selector — signed-in users only (Phase E5) */}
            {authReady && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">{t('contentSource')}</Label>
                <Select value={contentSource} onValueChange={setContentSource}>
                  <SelectTrigger className="bg-secondary border-border/60 h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hybrid">{t('hybridContent')}</SelectItem>
                    <SelectItem value="free">{t('freeContent')}</SelectItem>
                    <SelectItem value="own">{t('ownContent')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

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
                  <SelectItem value="all" rightSlot={totalByDifficulty}>
                    {t('allCategories')}
                  </SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.slug} value={cat.slug} rightSlot={categoryCounts[cat.slug] ?? 0}>
                      {t(cat.slug) || cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {t('availableQuestions')}: <span className="font-medium text-foreground">{totalQuestions}</span>
              </p>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">{t('numQuestions')}</Label>
              <Select
                value={String(numQuestions)}
                onValueChange={handleNumQuestionsChange}
                disabled={totalQuestions <= 0}
              >
                <SelectTrigger className="bg-secondary border-border/60 h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {questionOptions.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n <= 0 ? t('noQuestions') : `${n} ${t('questions')}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {totalQuestions > 0 && (
                <p className="text-xs text-muted-foreground">
                  {t('maxQuestions')}: <span className="font-medium text-foreground">{totalQuestions}</span>
                </p>
              )}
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
              disabled={totalQuestions <= 0}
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
