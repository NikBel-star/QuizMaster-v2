import React from 'react';
import { useLanguage } from '@/lib/i18n.jsx';
import { deleteCustomQuestion } from '@/lib/quizData';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function QuestionsList({ questions, onUpdate }) {
  const { t, lang } = useLanguage();

  const handleDelete = (id) => {
    deleteCustomQuestion(id);
    onUpdate?.();
  };

  const getText = (field) => {
    if (typeof field === 'object' && !Array.isArray(field)) return field[lang] || field.en || '';
    return field || '';
  };

  const getOptions = (opts) => {
    if (typeof opts === 'object' && !Array.isArray(opts)) return opts[lang] || opts.en || [];
    return opts || [];
  };

  if (questions.length === 0) return null;

  // Group by difficulty
  const grouped = {};
  questions.forEach((q) => {
    const diff = q.difficulty || 'beginner';
    if (!grouped[diff]) grouped[diff] = [];
    grouped[diff].push(q);
  });

  const diffLabel = (d) => {
    if (d === 'beginner') return t('beginner');
    if (d === 'intermediate') return t('intermediate');
    return t('advanced');
  };

  return (
    <div className="space-y-6">
      {Object.entries(grouped).map(([diff, qs]) => (
        <div key={diff}>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            {diffLabel(diff)}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {qs.map((q) => (
              <div
                key={q.id}
                className="bg-secondary/50 border border-border/60 rounded-xl p-4 relative group"
              >
                <button
                  onClick={() => handleDelete(q.id)}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-destructive/20 text-destructive flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
                <p className="text-sm font-medium mb-3 pr-6 line-clamp-2">
                  {getText(q.question)}
                </p>
                <div className="space-y-1">
                  {getOptions(q.options).map((opt, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'text-xs px-2 py-1.5 rounded-md',
                        idx === q.correctIndex
                          ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                          : 'text-muted-foreground'
                      )}
                    >
                      {opt}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}