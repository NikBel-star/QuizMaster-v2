import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useLanguage } from '@/lib/i18n.jsx';
import { getCustomQuestions, CATEGORIES, getBuiltInMcqQuestions } from '@/lib/quizData';
import { getBuiltInFillBlankQuestions, getCustomFillBlankQuestions } from '@/lib/fillBlankData';
import ManualEditor from '@/components/editor/ManualEditor';
import JsonEditor from '@/components/editor/JsonEditor';
import FillBlankJsonEditor from '@/components/editor/FillBlankJsonEditor';
import QuestionsList from '@/components/editor/QuestionsList';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion } from 'framer-motion';

export default function Editor() {
  const { t } = useLanguage();
  const [questions, setQuestions] = useState([]);
  const [filterDifficulty, setFilterDifficulty] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');

  const refresh = useCallback(async () => {
    const mcq = await getCustomQuestions();
    const fb = await getCustomFillBlankQuestions();
    const builtInMcq = getBuiltInMcqQuestions('all');
    const builtInFb = getBuiltInFillBlankQuestions('all');

    setQuestions([
      ...builtInMcq,
      ...builtInFb,
      ...mcq.map(q => ({ ...q, type: 'mcq' })),
      ...fb.map(q => ({ ...q, type: 'fill-blank' }))
    ]);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const filtered = questions.filter((q) => {
    const byDifficulty = filterDifficulty === 'all' || q.difficulty === filterDifficulty;
    const byCategory = filterCategory === 'all' || q.category === filterCategory;
    return byDifficulty && byCategory;
  });

  const categoryCounts = useMemo(() => {
    const counts = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
    const pool = filterDifficulty === 'all'
      ? questions
      : questions.filter((q) => q.difficulty === filterDifficulty);

    pool.forEach((q) => {
      if (!q.category) return;
      counts[q.category] = (counts[q.category] || 0) + 1;
    });

    return counts;
  }, [questions, filterDifficulty]);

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

          <Tabs defaultValue="manual" className="w-full">
            <div className="flex items-center justify-center mb-8">
              <TabsList className="bg-[#11111d]/50 border border-white/5 p-1 rounded-2xl h-12 w-full max-w-md">
                <TabsTrigger 
                  value="manual" 
                  className="flex-1 rounded-xl data-[state=active]:bg-[#1a1a2e] data-[state=active]:text-white transition-all duration-300"
                >
                  {t('manual')}
                </TabsTrigger>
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

            <TabsContent value="manual">
              <ManualEditor onSave={refresh} />
            </TabsContent>

            <TabsContent value="json">
              <JsonEditor onSave={refresh} />
            </TabsContent>

            <TabsContent value="fillblank">
              <FillBlankJsonEditor onSave={refresh} />
            </TabsContent>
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
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} rightSlot={categoryCounts[c] ?? 0}>
                        {t(c)}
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
