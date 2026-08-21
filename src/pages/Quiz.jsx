import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { getQuestionsWithRatio } from '@/lib/quizData';
import { saveQuizResult } from '@/api/history';
import { getActiveQuizNodeSlug, setActiveQuizNodeSlug } from '@/lib/quizNodes';
import QuestionCard from '@/components/quiz/QuestionCard';
import FillBlankCard from '@/components/quiz/FillBlankCard';
import QuizProgress from '@/components/quiz/QuizProgress';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ErrorBoundary from '@/components/common/ErrorBoundary';

export default function Quiz() {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const difficulty = urlParams.get('level') || urlParams.get('difficulty') || 'beginner';
  const category = urlParams.get('categorySlug') || urlParams.get('category') || 'all';
  const count = parseInt(urlParams.get('count')) || 10;
  const timerDuration = parseInt(urlParams.get('timer')) || 30;
  const source = urlParams.get('source') || 'hybrid';
  const [nodeSlug] = useState(() => setActiveQuizNodeSlug(urlParams.get('domainSlug') || urlParams.get('node') || getActiveQuizNodeSlug()));

  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(timerDuration);
  const [isAnswered, setIsAnswered] = useState(false);

  useEffect(() => {
    getQuestionsWithRatio(difficulty, count, category, nodeSlug, source).then(qs => {
      if (qs.length === 0) {
        navigate('/');
        return;
      }
      setQuestions(qs);
    });
  }, [difficulty, count, category, navigate, nodeSlug, source]);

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

  const handleSubmitFillBlank = (filledBlanks) => {
    if (isAnswered) return;
    setIsAnswered(true);
    setAnswers((prev) => ({ ...prev, [currentIndex]: filledBlanks }));
  };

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
      if (!q) return;
      if (q.type === 'fill-blank') {
        const filled = answers[i] || {};
        if (q.answers && q.answers.every((ans, bi) => filled[bi] === ans)) correct++;
      } else {
        if (answers[i] === q.correctIndex) correct++;
      }
    });
      const result = {
        level: difficulty,
        categorySlug: category,
        total: questions.length,
        correct,
        score: Math.round((correct / questions.length) * 100),
        lang,
        nodeSlug,
      };
    saveQuizResult(result, nodeSlug);
    navigate(`/results?correct=${correct}&total=${questions.length}&level=${difficulty}&domainSlug=${encodeURIComponent(nodeSlug)}`);
  };

  const translateQuestion = useCallback((q) => {
    if (!q) return null;
    try {
      const getText = (field) => {
        if (!field) return '';
        if (typeof field === 'object' && !Array.isArray(field)) {
          return field[lang] || field.en || Object.values(field)[0] || '';
        }
        return String(field);
      };

      if (q.type === 'fill-blank') {
        return {
          ...q,
          instruction: getText(q.instruction),
          explanation: getText(q.explanation),
        };
      }

      return {
        ...q,
        question: getText(q.question),
        options: (q.options && typeof q.options === 'object' && !Array.isArray(q.options))
          ? (q.options[lang] || q.options.en || Object.values(q.options)[0] || []) 
          : (Array.isArray(q.options) ? q.options : []),
        explanation: getText(q.explanation),
      };
    } catch (err) {
      console.error("Failed to translate question:", err);
      return q;
    }
  }, [lang]);

  const currentQuestion = translateQuestion(questions[currentIndex]);

  if (questions.length === 0 || !currentQuestion) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  console.log("Quiz rendering", { currentIndex, questionsCount: questions.length, hasCurrent: !!currentQuestion });

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 md:py-10">
      <ErrorBoundary>
        <QuizProgress current={currentIndex} total={questions.length} timeLeft={timeLeft} />

        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.25 }}
        >
          {currentQuestion?.type === 'fill-blank' ? (
            <FillBlankCard
              key={`fb-${currentIndex}`}
              question={currentQuestion}
              isAnswered={isAnswered}
              onSubmit={handleSubmitFillBlank}
              initialAnswers={answers[currentIndex]}
            />
          ) : currentQuestion ? (
            <QuestionCard
              question={currentQuestion}
              selectedIndex={answers[currentIndex]}
              isAnswered={isAnswered}
              onSelect={handleSelect}
            />
          ) : null}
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
      </ErrorBoundary>
    </div>
  );
}
