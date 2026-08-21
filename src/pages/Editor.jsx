import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useLanguage } from '@/lib/i18n.jsx';
import { getCustomQuestions, getBuiltInMcqQuestions } from '@/api/quiz';
import { getBuiltInFillBlankQuestions, getCustomFillBlankQuestions } from '@/api/quiz';
import JsonEditor from '@/components/editor/JsonEditor';
import FillBlankJsonEditor from '@/components/editor/FillBlankJsonEditor';
import QuestionsList from '@/components/editor/QuestionsList';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion } from 'framer-motion';
import { ensureQuizNodeDefaults, getActiveQuizNodeSlug, setActiveQuizNodeSlug, refreshDomainsFromApi } from '@/lib/quizNodes';
import { getCategories } from '@/api/categories';
import { getSubscription } from '@/api/subscriptions';
import PaywallOverlay from '@/components/common/PaywallOverlay';

export default function Editor() {
  const { t } = useLanguage();
  const [questions, setQuestions] = useState([]);
  const [filterDifficulty, setFilterDifficulty] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [nodes, setNodes] = useState([]);
  const [activeNodeSlug, setActiveNodeSlugState] = useState('javascript');
  const [categories, setCategories] = useState([]);
  const [subscription, setSubscription] = useState(null);

  useEffect(() => {
    const initialized = ensureQuizNodeDefaults();
    setNodes(initialized);
    setActiveNodeSlugState(getActiveQuizNodeSlug());
    // Server-truth domain cache refresh (Phase 5.4); cache fallback on failure.
    refreshDomainsFromApi().then((refreshed) => {
      setNodes(refreshed);
      setActiveNodeSlugState(getActiveQuizNodeSlug());
    });
    // Fetch subscription status for paywall (Phase 4C).
    getSubscription().then(setSubscription);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadCategories = async () => {
      const list = await getCategories(activeNodeSlug);
      if (cancelled) return;
      setCategories(list);
      if (filterCategory !== 'all' && !list.some((cat) => cat.slug === filterCategory)) {
        setFilterCategory('all');
      }
    };
    loadCategories();
    return () => { cancelled = true; };
  }, [activeNodeSlug, filterCategory]);

  const refresh = useCallback(async () => {
    const nodeSlug = activeNodeSlug || getActiveQuizNodeSlug();
    const mcq = await getCustomQuestions(nodeSlug);
    const fb = await getCustomFillBlankQuestions(nodeSlug);
    const builtInMcq = await getBuiltInMcqQuestions('all', nodeSlug);
    const builtInFb = await getBuiltInFillBlankQuestions(nodeSlug);

    setQuestions([
      ...builtInMcq,
      ...builtInFb,
      ...mcq,
      ...fb
    ]);
  }, [activeNodeSlug]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const filtered = questions.filter((q) => {
    const byDifficulty = filterDifficulty === 'all' || (q.level ?? q.difficulty) === filterDifficulty;
    const byCategory = filterCategory === 'all' || (q.categorySlug ?? q.category) === filterCategory;
    return byDifficulty && byCategory;
  });

  const categoryCounts = useMemo(() => {
    const counts = Object.fromEntries(categories.map((c) => [c.slug, 0]));
    const pool = filterDifficulty === 'all'
      ? questions
      : questions.filter((q) => (q.level ?? q.difficulty) === filterDifficulty);

    pool.forEach((q) => {
      const slug = q.categorySlug ?? q.category;
      if (!slug) return;
      counts[slug] = (counts[slug] || 0) + 1;
    });

    return counts;
  }, [questions, filterDifficulty, categories]);

  const totalByDifficulty = useMemo(
    () => Object.values(categoryCounts).reduce((sum, n) => sum + n, 0),
    [categoryCounts]
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="bg-card border border-border/60 rounded-2xl p-5 md:p-8 shadow-xl mb-8">
          <h1 className="text-2xl font-bold mb-6">{t('quizEditor')}</h1>

          <div className="mb-6 space-y-2 max-w-sm">
            <label className="text-sm font-medium text-muted-foreground">Domain</label>
            <Select
              value={activeNodeSlug}
              onValueChange={(value) => {
                setActiveNodeSlugState(value);
                setActiveQuizNodeSlug(value);
              }}
            >
              <SelectTrigger className="bg-secondary border-border/60 h-11">
                <SelectValue placeholder="Select node" />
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

          <Tabs defaultValue="json" className="w-full">
            <div className="flex items-center justify-center mb-8">
              <TabsList className="bg-[#11111d]/50 border border-white/5 p-1 rounded-2xl h-12 w-full max-w-sm">
                <TabsTrigger 
                  value="json" 
                  className="flex-1 rounded-xl data-[state=active]:bg-[#1a1a2e] data-[state=active]:text-white transition-all duration-300"
                >
                  {t('json')}
                </TabsTrigger>
                <TabsTrigger 
                  value="fillblank" 
                  className="flex-1 rounded-xl text-violet-400 data-[state=active]:bg-[#1a1a2e] data-[state=active]:text-white transition-all duration-300"
                >
                  Fill Blanks
                </TabsTrigger>
              </TabsList>
            </div>

            <PaywallOverlay subscription={subscription}>
              <TabsContent value="json">
                <JsonEditor onSave={refresh} nodeSlug={activeNodeSlug} />
              </TabsContent>

              <TabsContent value="fillblank">
                <FillBlankJsonEditor onSave={refresh} nodeSlug={activeNodeSlug} />
              </TabsContent>
            </PaywallOverlay>
          </Tabs>
        </div>

        {questions.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">{t('allQuestions')}</h2>
              <div className="flex items-center gap-2">
                <Select value={filterDifficulty} onValueChange={setFilterDifficulty}>
                  <SelectTrigger className="w-40 bg-secondary border-border/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('allDifficulties')}</SelectItem>
                    <SelectItem value="beginner">{t('beginner')}</SelectItem>
                    <SelectItem value="intermediate">{t('intermediate')}</SelectItem>
                    <SelectItem value="advanced">{t('advanced')}</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="w-40 bg-secondary border-border/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" rightSlot={totalByDifficulty}>
                      {t('allCategories')}
                    </SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.slug} value={c.slug} rightSlot={categoryCounts[c.slug] ?? 0}>
                        {t(c.slug) || c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <QuestionsList questions={filtered} onUpdate={refresh} />
          </div>
        )}
      </motion.div>
    </div>
  );
}
