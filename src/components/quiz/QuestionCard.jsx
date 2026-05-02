import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Play } from 'lucide-react';
import { cn } from '@/lib/utils';

const optionLabels = ['A', 'B', 'C', 'D'];

export default function QuestionCard({ question, selectedIndex, isAnswered, onSelect }) {
  const getOptionStyle = (idx) => {
    if (!isAnswered) {
      return selectedIndex === idx
        ? 'border-primary bg-primary/10'
        : 'border-border/60 bg-secondary/50 hover:border-primary/40 hover:bg-secondary';
    }
    if (idx === question.correctIndex) return 'border-green-500 bg-green-500/20';
    if (idx === selectedIndex && idx !== question.correctIndex) return 'border-red-500 bg-red-500/20';
    return 'border-border/40 bg-secondary/30 opacity-50';
  };

  return (
    <div className="bg-card border border-border/60 rounded-2xl p-5 md:p-8 shadow-xl">
      <div className="flex items-start gap-3 mb-6">
        <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center shrink-0 mt-0.5">
          <Play className="w-4 h-4 text-primary" />
        </div>
        <h2 className="text-base md:text-lg font-semibold leading-relaxed">{question.question}</h2>
      </div>

      <div className="space-y-3">
        {question?.options?.map((option, idx) => (
          <motion.button
            key={idx}
            whileHover={!isAnswered ? { scale: 1.01 } : {}}
            whileTap={!isAnswered ? { scale: 0.99 } : {}}
            onClick={() => !isAnswered && onSelect(idx)}
            disabled={isAnswered}
            className={cn(
              'w-full flex items-center gap-3 p-3 md:p-4 rounded-xl border-2 transition-all text-left',
              getOptionStyle(idx)
            )}
          >
            <span className={cn(
              'w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0',
              isAnswered && idx === question.correctIndex ? 'bg-green-500 text-white' :
              isAnswered && idx === selectedIndex && idx !== question.correctIndex ? 'bg-red-500 text-white' :
              selectedIndex === idx ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
            )}>
              {isAnswered && idx === question.correctIndex ? <CheckCircle className="w-4 h-4" /> :
               isAnswered && idx === selectedIndex && idx !== question.correctIndex ? <XCircle className="w-4 h-4" /> :
               optionLabels[idx]}
            </span>
            <span className="text-sm md:text-base">{option}</span>
          </motion.button>
        ))}
      </div>

      <AnimatePresence>
        {isAnswered && question.explanation && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-5"
          >
            <div className={cn(
              'rounded-xl p-4',
              selectedIndex === question.correctIndex
                ? 'bg-green-500/10 border border-green-500/30'
                : 'bg-red-500/10 border border-red-500/30'
            )}>
              <div className="flex items-center gap-2 mb-1">
                {selectedIndex === question.correctIndex
                  ? <CheckCircle className="w-4 h-4 text-green-400" />
                  : <XCircle className="w-4 h-4 text-red-400" />
                }
                <span className={cn(
                  'text-sm font-semibold',
                  selectedIndex === question.correctIndex ? 'text-green-400' : 'text-red-400'
                )}>
                  {selectedIndex === question.correctIndex ? '✓' : '✗'}
                </span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">{question.explanation}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}