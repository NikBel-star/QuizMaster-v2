import React from 'react';
import { useLanguage } from '@/lib/i18n.jsx';
import { Clock } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

export default function QuizProgress({ current, total, timeLeft }) {
  const { t } = useLanguage();
  const progress = total > 0 ? ((current + 1) / total) * 100 : 0;

  return (
    <div className="flex items-center gap-4 mb-6">
      <div className="flex-1">
        <p className="text-xs text-muted-foreground mb-2">
          {t('question')} {current + 1} {t('of')} {total}
        </p>
        <Progress value={progress} className="h-2" />
      </div>
      <div className="flex items-center gap-2 bg-secondary rounded-xl px-3 py-2">
        <Clock className="w-4 h-4 text-primary" />
        <span className="text-lg font-bold tabular-nums">{timeLeft}</span>
        <span className="text-xs text-muted-foreground">{t('sec')}</span>
      </div>
    </div>
  );
}