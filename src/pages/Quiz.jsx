import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { getQuestions, saveQuizResult } from '@/lib/quizData';
import QuestionCard from '@/components/quiz/QuestionCard';
import QuizProgress from '@/components/quiz/QuizProgress';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Quiz() {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const difficulty = urlParams.get('difficulty') || 'beginner';
  const count = parseInt(urlParams.get('count')) || 10;
  const timerDuration = parseInt(urlParams.get('timer')) || 30;

  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(timerDuration);
  const [isAnswered, setIsAnswered] = useState(false);

  useEffect(() => {
    getQuestions(difficulty, lang, count).then(qs => {
      if (qs.length === 0) {
        navigate('/');
        return;
      }
      setQuestions(qs);
    });
  }, [difficulty, lang, count, navigate]);

  useEffect(() => {
    if (isAnswered || questions.length === 0) return;
    if (timeLeft <= 0) {
      handleSelect(-1);
      return;
    }
    const interval = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft, isAnswered, questions.length]);

  const handleSelect = useCallback((idx) => {
    if (isAnswered) return;
    setIsAnswered(true);
    setAnswers((prev) => ({ ...prev, [currentIndex]: idx }));
  }, [isAnswered, currentIndex]);

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setIsAnswered(false);
      setTimeLeft(timerDuration);
    } else {
      finishQuiz();
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setIsAnswered(true);
    }
  };

  const finishQuiz = () => {
    let correct = 0;
    questions.forEach((q, i) => {
      if (answers[i] === q.correctIndex) correct++;
    });
    const result = {
      difficulty,
      total: questions.length,
      correct,
      score: Math.round((correct / questions.length) * 100),
      lang,
    };
    saveQuizResult(result);
    navigate(`/results?correct=${correct}&total=${questions.length}&difficulty=${difficulty}`);
  };

  if (questions.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];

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
          <QuestionCard
            question={currentQuestion}
            selectedIndex={answers[currentIndex]}
            isAnswered={isAnswered}
            onSelect={handleSelect}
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
          {t('back')}
        </Button>
        <Button
          onClick={handleNext}
          disabled={!isAnswered}
          className="bg-primary hover:bg-primary/90 gap-2"
        >
          {t('next')}
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}