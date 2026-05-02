import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/lib/i18n.jsx';
import { saveCustomQuestion, CATEGORIES, getCategoryQuestionCounts } from '@/lib/quizData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Save } from 'lucide-react';
import { toast } from 'sonner';

const defaultForm = {
  questionText: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  difficulty: 'beginner',
  category: 'variables',
  explanation: '',
};

export default function ManualEditor({ onSave }) {
  const { t } = useLanguage();
  const [form, setForm] = useState(defaultForm);
  const [categoryCounts, setCategoryCounts] = useState(() =>
    Object.fromEntries(CATEGORIES.map((c) => [c, 0]))
  );

  useEffect(() => {
    let cancelled = false;

    const loadCounts = async () => {
      const counts = await getCategoryQuestionCounts(form.difficulty);
      if (!cancelled) {
        setCategoryCounts(counts);
      }
    };

    loadCounts();
    return () => {
      cancelled = true;
    };
  }, [form.difficulty]);

  const handleOptionChange = (idx, value) => {
    const newOpts = [...form.options];
    newOpts[idx] = value;
    setForm({ ...form, options: newOpts });
  };

  const handleSubmit = async () => {
    if (!form.questionText || form.options.some((o) => !o)) {
      toast.error('Please fill all fields');
      return;
    }
    const question = {
      question: form.questionText,
      options: form.options,
      correctIndex: form.correctIndex,
      difficulty: form.difficulty,
      category: form.category,
      explanation: form.explanation,
    };
    await saveCustomQuestion(question);
    setCategoryCounts(await getCategoryQuestionCounts(form.difficulty));
    setForm(defaultForm);
    onSave?.();
    toast.success('Question saved!');
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label>{t('questionText')}</Label>
        <Textarea
          value={form.questionText}
          onChange={(e) => setForm({ ...form, questionText: e.target.value })}
          className="bg-secondary border-border/60 min-h-[80px]"
          placeholder="..."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {form.options.map((opt, idx) => (
          <div key={idx} className="space-y-1">
            <Label className="text-xs">{t('option')} {idx}</Label>
            <Input
              value={opt}
              onChange={(e) => handleOptionChange(idx, e.target.value)}
              className="bg-secondary border-border/60"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">{t('correctOption')}</Label>
          <Select value={String(form.correctIndex)} onValueChange={(v) => setForm({ ...form, correctIndex: Number(v) })}>
            <SelectTrigger className="bg-secondary border-border/60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[0, 1, 2, 3].map((n) => (
                <SelectItem key={n} value={String(n)}>{n}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">{t('difficulty')}</Label>
          <Select value={form.difficulty} onValueChange={(v) => setForm({ ...form, difficulty: v })}>
            <SelectTrigger className="bg-secondary border-border/60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="beginner">{t('beginner')}</SelectItem>
              <SelectItem value="intermediate">{t('intermediate')}</SelectItem>
              <SelectItem value="advanced">{t('advanced')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">{t('category')}</Label>
          <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
            <SelectTrigger className="bg-secondary border-border/60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c} rightSlot={categoryCounts[c] ?? 0}>
                  {t(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs">{t('explanation')}</Label>
        <Textarea
          value={form.explanation}
          onChange={(e) => setForm({ ...form, explanation: e.target.value })}
          className="bg-secondary border-border/60"
          placeholder="..."
        />
      </div>

      <Button onClick={handleSubmit} className="bg-primary hover:bg-primary/90 gap-2">
        <Save className="w-4 h-4" />
        {t('saveQuestion')}
      </Button>
    </div>
  );
}
