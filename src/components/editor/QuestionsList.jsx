import React from 'react';
import { useLanguage } from '@/lib/i18n.jsx';
import { deleteCustomQuestion } from '@/api/quiz';
import { deleteCustomFillBlankQuestion } from '@/api/quiz';
import { X, Code2, ListTodo } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function QuestionsList({ questions, onUpdate }) {
  const { t, lang } = useLanguage();

  const handleDelete = async (id, type) => {
    if (!id) return;
    if (type === 'fill-blank') {
      await deleteCustomFillBlankQuestion(id);
    } else {
      await deleteCustomQuestion(id);
    }
    onUpdate?.();
  };

  const getText = (field) => {
    if (field && typeof field === 'object' && !Array.isArray(field)) return field[lang] || field.en || '';
    return field || '';
  };

  const getOptions = (opts) => {
    if (opts && typeof opts === 'object' && !Array.isArray(opts)) return opts[lang] || opts.en || [];
    return opts || [];
  };

  if (questions.length === 0) return null;

  // Group by level (canonical; legacy `difficulty` tolerated)
  const grouped = {};
  questions.forEach((q) => {
    const diff = (q.level ?? q.difficulty) || 'beginner';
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
                  onClick={() => handleDelete(q.id, q.type)}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-destructive/20 text-destructive flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
                
                <div className="flex items-center gap-2 mb-2">
                  {q.type === 'fill-blank' ? (
                    <>
                      <Code2 className="w-3 h-3 text-violet-400" />
                      <span className="text-[10px] font-bold text-violet-400/80 uppercase">Fill Blank</span>
                    </>
                  ) : (
                    <>
                      <ListTodo className="w-3 h-3 text-primary" />
                      <span className="text-[10px] font-bold text-primary/80 uppercase">Multiple Choice</span>
                    </>
                  )}
                  {q.requiredTier && q.requiredTier !== 'free' && (
                    <span className={cn(
                      'text-[10px] font-bold uppercase px-1.5 py-0.5 rounded',
                      q.requiredTier === 'pro' ? 'bg-amber-500/20 text-amber-400' : 'bg-blue-500/20 text-blue-400'
                    )}>
                      {q.requiredTier}
                    </span>
                  )}
                  <span className="ml-auto text-[10px] text-muted-foreground uppercase">
                    {q.isBuiltIn ? 'Built-in' : 'Custom'}
                  </span>
                </div>

                <p className="text-sm font-medium mb-3 pr-6 line-clamp-2">
                  {q.type === 'fill-blank' ? getText(q.instruction) : getText(q.question)}
                </p>

                {q.type === 'fill-blank' ? (
                  <div className="bg-black/20 rounded-lg p-2 font-mono text-[10px] text-muted-foreground break-all">
                    {q.template}
                  </div>
                ) : (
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
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
