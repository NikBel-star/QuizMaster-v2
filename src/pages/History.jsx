import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { getQuizHistory } from '@/api/history';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Trophy, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';

export default function History() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);

  useEffect(() => {
    getQuizHistory().then(setHistory);
  }, []);

  const getDiffLabel = (d) => {
    if (d === 'beginner') return t('beginner');
    if (d === 'intermediate') return t('intermediate');
    return t('advanced');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-bold">{t('history')}</h1>
      </div>

      {history.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          {t('noQuestions')}
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="bg-card border border-border/60 rounded-xl p-4 flex items-center justify-between"
            >
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                  item.score >= 80 ? 'bg-green-500/10' : item.score >= 50 ? 'bg-yellow-500/10' : 'bg-red-500/10'
                }`}>
                  <Trophy className={`w-5 h-5 ${
                    item.score >= 80 ? 'text-green-400' : item.score >= 50 ? 'text-yellow-400' : 'text-red-400'
                  }`} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm">{getDiffLabel(item.level)}</p>
                    {item.domainSlug && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border/40 uppercase tracking-wider font-medium">
                        {item.domainSlug}
                      </span>
                    )}
                    {item.categorySlug && item.categorySlug !== 'all' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 uppercase tracking-wider font-medium">
                        {t(item.categorySlug)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="w-3 h-3" />
                    {format(new Date(item.date), 'MMM d, yyyy HH:mm')}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold">{item.score}%</p>
                <p className="text-xs text-muted-foreground">
                  {item.correct !== undefined && item.correct !== null 
                    ? item.correct 
                    : Math.round((item.score * item.total) / 100)}/{item.total}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
