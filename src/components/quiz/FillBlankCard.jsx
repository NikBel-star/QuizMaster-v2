import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Code2, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

// Parse "alert( {{0}} . {{1}} );" → array of {type:'text'|'blank', content?, index?}
function parseTemplate(template) {
  if (!template) return [];
  const parts = [];
  const regex = /\{\{(\d+)\}\}/g;
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(template)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: template.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'blank', index: parseInt(match[1], 10) });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < template.length) {
    parts.push({ type: 'text', content: template.slice(lastIndex) });
  }
  return parts;
}

export default function FillBlankCard({ question, isAnswered, onSubmit, initialAnswers = {} }) {
  const totalBlanks = question?.answers?.length || 0;
  const [filledBlanks, setFilledBlanks] = useState(initialAnswers);
  const [selectedBlank, setSelectedBlank] = useState(null);

  const filledCount = Object.keys(filledBlanks || {}).length;
  const allFilled = filledCount === totalBlanks;

  const handleBlankClick = useCallback((idx) => {
    if (isAnswered) return;
    if (filledBlanks[idx] !== undefined) {
      // Clear the blank
      setFilledBlanks((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
      setSelectedBlank(null);
    } else {
      setSelectedBlank((prev) => (prev === idx ? null : idx));
    }
  }, [isAnswered, filledBlanks]);

  const handleWordClick = useCallback((word) => {
    if (isAnswered) return;
    // Determine target blank: selected or first empty
    let target = selectedBlank;
    if (target === null || filledBlanks[target] !== undefined) {
      // find first empty blank
      for (let i = 0; i < totalBlanks; i++) {
        if (filledBlanks[i] === undefined) { target = i; break; }
      }
    }
    if (target === null || target === undefined) return;
    setFilledBlanks((prev) => ({ ...prev, [target]: word }));
    // auto-advance selected blank to next empty
    let next = null;
    for (let i = target + 1; i < totalBlanks; i++) {
      if (filledBlanks[i] === undefined && i !== target) { next = i; break; }
    }
    setSelectedBlank(next);
  }, [isAnswered, selectedBlank, filledBlanks, totalBlanks]);

  const handleCheck = () => {
    if (!allFilled || isAnswered) return;
    onSubmit(filledBlanks);
  };

  const isCorrect = isAnswered &&
    question?.answers?.every((ans, i) => filledBlanks[i] === ans);

  const parts = parseTemplate(question.template);

  return (
    <div className="bg-card/80 backdrop-blur-sm border border-border/60 rounded-3xl p-6 md:p-10 shadow-2xl shadow-primary/5 relative overflow-hidden">
      {/* Decorative background element */}
      <div className="absolute -top-24 -right-24 w-48 h-48 bg-violet-500/5 rounded-full blur-3xl pointer-events-none" />
      
      {/* Header */}
      <div className="flex items-start gap-4 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center shrink-0 mt-0.5 border border-violet-500/20 shadow-inner">
          <Code2 className="w-6 h-6 text-violet-400" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-violet-400 uppercase tracking-widest mb-1">Fill the Blank</h3>
          <p className="text-lg md:text-xl font-bold leading-tight text-foreground/90">{question.instruction}</p>
        </div>
      </div>

      {/* Code Snippet */}
      {question.codeSnippet && (
        <div className="mb-8 rounded-2xl overflow-hidden border border-border/40 shadow-lg group">
          <div className="flex items-center gap-2 px-4 py-2.5 bg-[#1a1a2e]/80 border-b border-border/30 backdrop-blur-md">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-500/60" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
              <div className="w-3 h-3 rounded-full bg-green-500/60" />
            </div>
            <span className="text-[10px] text-muted-foreground/70 ml-2 font-mono uppercase tracking-widest">context.js</span>
          </div>
          <pre className="bg-[#0d1117] px-6 py-5 text-sm font-mono text-[#e6edf3] overflow-x-auto leading-relaxed whitespace-pre-wrap scrollbar-hide">
            {question.codeSnippet}
          </pre>
        </div>
      )}

      {/* Interactive Template Area */}
      <div className="mb-8 p-1 rounded-2xl bg-gradient-to-r from-violet-500/20 via-border/40 to-fuchsia-500/20">
        <div className="rounded-[14px] bg-[#0d1117] border border-white/5 px-6 py-8 overflow-x-auto shadow-inner">
          <div className="flex flex-wrap items-center gap-2 font-mono text-base md:text-lg min-h-[3rem]">
            {parts.map((part, pi) => {
              if (part.type === 'text') {
                return (
                  <span key={pi} className="text-[#e6edf3] whitespace-pre opacity-90">{part.content}</span>
                );
              }
              
              const idx = part.index;
              const filled = filledBlanks[idx];
              const isSelected = selectedBlank === idx;
              const correct = isAnswered && filled === question?.answers?.[idx];
              const wrong = isAnswered && filled !== question?.answers?.[idx];

              return (
                <motion.button
                  key={pi}
                  onClick={() => handleBlankClick(idx)}
                  whileHover={!isAnswered ? { scale: 1.02, y: -1 } : {}}
                  whileTap={!isAnswered ? { scale: 0.98 } : {}}
                  className={cn(
                    'inline-flex items-center justify-center min-w-[90px] h-10 px-4 rounded-xl border-2 text-sm font-bold transition-all duration-300',
                    !isAnswered && !filled && !isSelected && 'border-white/10 bg-white/5 text-transparent',
                    !isAnswered && !filled && isSelected && 'border-violet-500 bg-violet-500/10 shadow-[0_0_15px_rgba(139,92,246,0.3)]',
                    !isAnswered && filled && !isSelected && 'border-violet-400/40 bg-violet-500/10 text-violet-200',
                    !isAnswered && filled && isSelected && 'border-violet-400 bg-violet-500/20 text-white',
                    isAnswered && correct && 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)]',
                    isAnswered && wrong && 'border-rose-500/60 bg-rose-500/20 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.2)]',
                  )}
                >
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={filled || 'empty'}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className="whitespace-nowrap"
                    >
                      {filled || (isSelected ? <motion.span animate={{ opacity: [1, 0] }} transition={{ duration: 0.8, repeat: Infinity }}>▎</motion.span> : '••••')}
                    </motion.span>
                  </AnimatePresence>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Correct answer hint if wrong */}
      <AnimatePresence>
        {isAnswered && !isCorrect && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20"
          >
            <div className="flex items-center gap-2 text-emerald-400/80 font-mono text-sm">
              <CheckCircle className="w-4 h-4" />
              <span className="font-bold">Correct solution:</span>
              <div className="flex flex-wrap gap-2 ml-2">
                {question?.answers?.map((ans, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                    {ans}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Word Bank Area */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] font-bold">Word Bank</p>
          <span className="text-[10px] text-muted-foreground/60 italic">Tap to fill or clear</span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {question?.wordBank?.map((word, wi) => {
            const isUsed = Object.values(filledBlanks).includes(word);
            return (
              <motion.button
                key={wi}
                onClick={() => handleWordClick(word)}
                disabled={isAnswered}
                whileHover={!isAnswered ? { scale: 1.05, y: -2 } : {}}
                whileTap={!isAnswered ? { scale: 0.95 } : {}}
                className={cn(
                  'px-4 py-2 rounded-xl border text-sm font-mono font-bold transition-all duration-300',
                  !isAnswered && !isUsed && 'border-border/60 bg-secondary/40 text-foreground/80 hover:border-violet-500/50 hover:bg-violet-500/10 hover:text-violet-200 cursor-pointer shadow-sm',
                  !isAnswered && isUsed && 'border-violet-500/30 bg-violet-500/5 text-violet-400/60 cursor-pointer',
                  isAnswered && 'border-border/20 bg-secondary/20 text-muted-foreground/40 cursor-not-allowed',
                )}
              >
                {word}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Action Area */}
      <AnimatePresence mode="wait">
        {!isAnswered ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Button
              onClick={handleCheck}
              disabled={!allFilled}
              className={cn(
                'w-full h-14 rounded-2xl font-bold text-base transition-all duration-500 shadow-lg',
                allFilled
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white shadow-violet-500/20'
                  : 'bg-secondary/60 text-muted-foreground cursor-not-allowed grayscale opacity-60',
              )}
            >
              {allFilled ? (
                <span className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  Check Solution
                </span>
              ) : (
                `Complete the code (${filledCount}/${totalBlanks})`
              )}
            </Button>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              'rounded-2xl p-6 border transition-all duration-500',
              isCorrect
                ? 'bg-emerald-500/10 border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.1)]'
                : 'bg-rose-500/10 border-rose-500/30 shadow-[0_0_20px_rgba(244,63,94,0.1)]',
            )}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className={cn(
                'w-8 h-8 rounded-full flex items-center justify-center',
                isCorrect ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
              )}>
                {isCorrect ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
              </div>
              <span className={cn('text-lg font-bold tracking-tight', isCorrect ? 'text-emerald-400' : 'text-rose-400')}>
                {isCorrect ? 'Outstanding!' : 'Not quite right'}
              </span>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm">
              {question.explanation}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
