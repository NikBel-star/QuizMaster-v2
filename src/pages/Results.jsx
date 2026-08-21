import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { Button } from '@/components/ui/button';
import { Trophy, Home, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Results() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const correct = parseInt(urlParams.get('correct')) || 0;
  const total = parseInt(urlParams.get('total')) || 1;
  const difficulty = urlParams.get('level') || urlParams.get('difficulty') || 'beginner';
  const nodeSlug = urlParams.get('domainSlug') || urlParams.get('node') || 'javascript';
  const score = Math.round((correct / total) * 100);

  const getMessage = () => {
    if (score >= 80) return t('excellent');
    if (score >= 50) return t('good');
    return t('needsPractice');
  };

  const getColor = () => {
    if (score >= 80) return 'text-green-400';
    if (score >= 50) return 'text-yellow-400';
    return 'text-red-400';
  };

  return (
    <div className="flex items-center justify-center px-4 py-10 md:py-20">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <div className="bg-card border border-border/60 rounded-2xl p-8 md:p-10 shadow-2xl text-center">
          <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-6">
            <Trophy className="w-10 h-10 text-primary" />
          </div>

          <h1 className="text-2xl font-bold mb-2">{t('results')}</h1>
          <p className={`text-lg font-semibold mb-6 ${getColor()}`}>{getMessage()}</p>

          <div className="relative w-40 h-40 mx-auto mb-6">
            <svg className="w-full h-full" viewBox="0 0 100 100">
              <circle
                cx="50" cy="50" r="42"
                stroke="hsl(var(--muted))"
                strokeWidth="8"
                fill="none"
              />
              <motion.circle
                cx="50" cy="50" r="42"
                stroke="hsl(var(--primary))"
                strokeWidth="8"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${score * 2.64} ${264}`}
                strokeDashoffset="0"
                transform="rotate(-90 50 50)"
                initial={{ strokeDasharray: "0 264" }}
                animate={{ strokeDasharray: `${score * 2.64} ${264 - score * 2.64}` }}
                transition={{ duration: 1.5, ease: "easeOut" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold">{score}%</span>
              <span className="text-xs text-muted-foreground">{correct}/{total}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              onClick={() => navigate(`/quiz?level=${difficulty}&count=${total}&timer=30&domainSlug=${encodeURIComponent(nodeSlug)}`)}
              className="flex-1 gap-2 bg-primary hover:bg-primary/90"
            >
              <RotateCcw className="w-4 h-4" />
              {t('restart')}
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate('/')}
              className="flex-1 gap-2"
            >
              <Home className="w-4 h-4" />
              {t('home')}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
