import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { getFillBlankQuestions } from '@/lib/fillBlankData';
import { getActiveQuizNodeSlug, setActiveQuizNodeSlug } from '@/lib/quizNodes';
import FillBlankCard from '@/components/quiz/FillBlankCard';
import QuizProgress from '@/components/quiz/QuizProgress';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { saveQuizResult } from '@/api/history';

export default function FillBlankQuiz() {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const difficulty = urlParams.get('level') || urlParams.get('difficulty') || 'beginner';
  const count = parseInt(urlParams.get('count')) || 5;
  const timerDuration = parseInt(urlParams.get('timer')) || 60;
  const [nodeSlug] = useState(() => setActiveQuizNodeSlug(urlParams.get('domainSlug') || urlParams.get('node') || getActiveQuizNodeSlug()));

  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { qIndex: filledBlanks obj }
  const [isAnswered, setIsAnswered] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timerDuration);

  useEffect(() => {
    (async () => {
      const qs = await getFillBlankQuestions(difficulty, count, nodeSlug);
      if (qs.length === 0) { navigate('/'); return; }
      setQuestions(qs);
    })();
  }, [difficulty, count, navigate, nodeSlug]);

  // Timer
  useEffect(() => {
    if (isAnswered || questions.length === 0) return;
    if (timeLeft <= 0) {
      // Time's up — auto-submit empty answer
      setIsAnswered(true);
      setAnswers((prev) => ({ ...prev, [currentIndex]: {} }));
      return;
    }
    const interval = setInterval(() => setTimeLeft((p) => p - 1), 1000);
    return () => clearInterval(interval);
  }, [timeLeft, isAnswered, questions.length, currentIndex]);

  const handleSubmit = (filledBlanks) => {
    if (isAnswered) return;
    setIsAnswered(true);
    setAnswers((prev) => ({ ...prev, [currentIndex]: filledBlanks }));
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((p) => p + 1);
      setIsAnswered(false);
      setTimeLeft(timerDuration);
    } else {
      finishQuiz();
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      setCurrentIndex((p) => p - 1);
      setIsAnswered(true);
    }
  };

  const finishQuiz = () => {
    let correct = 0;
    questions.forEach((q, i) => {
      const filled = answers[i] || {};
      if (q.answers.every((ans, bi) => filled[bi] === ans)) correct++;
    });
      const result = {
        level: difficulty,
        total: questions.length,
        correct,
        score: Math.round((correct / questions.length) * 100),
        lang,
        mode: 'fill-blank',
        nodeSlug,
      };
    saveQuizResult(result, nodeSlug);
    navigate(`/results?correct=${correct}&total=${questions.length}&level=${difficulty}&domainSlug=${encodeURIComponent(nodeSlug)}`);
  };

  if (questions.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
      </div>
    );
  }

  const translateQuestion = (q) => {
    if (!q) return null;
    const getText = (field) => {
      if (typeof field === 'object' && !Array.isArray(field)) {
        return field[lang] || field.en || Object.values(field)[0] || '';
      }
      return field || '';
    };
    return {
      ...q,
      instruction: getText(q.instruction),
      explanation: getText(q.explanation),
    };
  };

  const currentQuestion = translateQuestion(questions[currentIndex]);
  // key resets FillBlankCard state on question change
  const cardKey = `${currentIndex}-${currentQuestion.id}`;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 md:py-10">
      <QuizProgress current={currentIndex} total={questions.length} timeLeft={timeLeft} />

      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.25 }}
        >
          <FillBlankCard
            key={cardKey}
            question={currentQuestion}
            isAnswered={isAnswered}
            onSubmit={handleSubmit}
          />
        </motion.div>
      </AnimatePresence>

      <div className="flex justify-between items-center mt-6">
        <Button
          variant="outline"
          onClick={handleBack}
          disabled={currentIndex === 0}
          className="gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
        <Button
          onClick={handleNext}
          disabled={!isAnswered}
          className="bg-violet-600 hover:bg-violet-500 text-white gap-2"
        >
          {currentIndex < questions.length - 1 ? 'Next' : 'Finish'}
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
