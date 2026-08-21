import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/lib/i18n.jsx';
import { saveCustomQuestionsFromJSON, getCategoryQuestionCounts } from '@/lib/quizData';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Save, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCategories } from '@/api/categories';
import { getQuizBankDocument } from '@/api/quiz';
import { validateMcqQuestionBatch, validateQuizHierarchy } from '@/lib/questionValidation';
import { parseQuizFromWire } from '@/lib/schema';

export default function JsonEditor({ onSave, nodeSlug }) {
  const { t } = useLanguage();
  const [jsonText, setJsonText] = useState('');
  const [copied, setCopied] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('variables');
  const [selectedDifficulty, setSelectedDifficulty] = useState('beginner');
  const [categories, setCategories] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({});

  useEffect(() => {
    let cancelled = false;
    const loadCategories = async () => {
      const list = await getCategories(nodeSlug);
      if (cancelled) return;
      setCategories(list);
      if (list.length > 0 && !list.some((cat) => cat.slug === selectedCategory)) {
        setSelectedCategory(list[0].slug);
      }
    };
    loadCategories();
    return () => {
      cancelled = true;
    };
  }, [nodeSlug, selectedCategory]);

  useEffect(() => {
    let cancelled = false;

    const loadCounts = async () => {
      const counts = await getCategoryQuestionCounts(selectedDifficulty, nodeSlug);
      if (!cancelled) {
        setCategoryCounts(counts);
      }
    };

    loadCounts();
    return () => {
      cancelled = true;
    };
  }, [selectedDifficulty, nodeSlug]);

const getDynamicExample = () => {
    return `[
  {
    "type": "mcq",
    "domainSlug": "${nodeSlug || 'javascript'}",
    "level": "${selectedDifficulty}",
    "categorySlug": "${selectedCategory}",
    "question": {
      "en": "Your question here...",
      "ka": "თქვენი შეკითხვა ქართულად...",
      "ru": "Ваш вопрос на русском..."
    },
    "options": {
      "en": ["Option 1", "Option 2", "Option 3", "Option 4"],
      "ka": ["ვარიანტი 1", "ვარიანტი 2", "ვარიანტი 3", "ვარიანტი 4"],
      "ru": ["Вариант 1", "Вариант 2", "Вариант 3", "Вариaнт 4"]
    },
    "correctIndex": 0,
    "explanation": {
      "en": "Explanation why Option 1 is correct.",
      "ka": "ახსნა, თუ რატომ არის ვარიანტი 1 სწორი.",
      "ru": "Объяснение, почему Вариант 1 правильный."
    },
    "requiredTier": "free"
  }
]`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getDynamicExample());
    setCopied(true);
    toast.success(t('copied') || 'Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    if (!jsonText.trim()) {
      toast.error(t('pasteJsonError') || 'Please paste some JSON first');
      return;
    }
    try {
      const parsed = JSON.parse(jsonText);
      if (!Array.isArray(parsed)) {
        toast.error(t('pasteJsonError') || 'Expected an array of questions');
        return;
      }
      const allowedSlugs = categories.map((c) => c.slug);
      const canonical = parsed.map((q) => parseQuizFromWire({ ...q, type: 'mcq' }));
      // Field-level checks (localized text, options, batch uniformity).
      validateMcqQuestionBatch(canonical, allowedSlugs);
      // Hierarchy check against the current domain's quiz-bank document.
      validateQuizHierarchy(canonical, await getQuizBankDocument(nodeSlug));

      try {
        await saveCustomQuestionsFromJSON(canonical, nodeSlug);
        setCategoryCounts(await getCategoryQuestionCounts(selectedDifficulty, nodeSlug));
        setJsonText('');
        onSave?.();
        toast.success(t('saveSuccess') || `${parsed.length} question(s) saved successfully!`);
      } catch (err) {
        toast.error(err?.message || t('saveFail') || 'Failed to save question(s)');
      }
    } catch (err) {
      toast.error(err?.message || t('invalidJson') || 'Invalid JSON format');
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Label className="text-sm font-medium text-foreground/80">
            {t('jsonExample')}
          </Label>
          
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={selectedDifficulty} onValueChange={setSelectedDifficulty}>
              <SelectTrigger className="w-[160px] h-9 bg-secondary/50 border-border/40">
                <SelectValue placeholder="Difficulty" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="beginner">{t('beginner') || 'Beginner'}</SelectItem>
                <SelectItem value="intermediate">{t('intermediate') || 'Intermediate'}</SelectItem>
                <SelectItem value="advanced">{t('advanced') || 'Advanced'}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-[140px] h-9 bg-secondary/50 border-border/40">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map(cat => (
                  <SelectItem key={cat.slug} value={cat.slug} rightSlot={categoryCounts[cat.slug] ?? 0}>
                    {t(cat.slug) || cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleCopy}
              className="h-9 gap-2 bg-secondary/50 border-border/40 hover:bg-secondary"
            >
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              {t('copy') || 'Copy'}
            </Button>
          </div>
        </div>

        <div className="bg-[#1e1e2e] border border-border/40 rounded-2xl p-6 overflow-hidden">
          <p className="mb-3 text-xs text-amber-300/80">
            Keep the structure stable: <code className="font-mono text-amber-200">question</code>, <code className="font-mono text-amber-200">options</code>, <code className="font-mono text-amber-200">correctIndex</code>, and <code className="font-mono text-amber-200">explanation</code> are validated before save. <code className="font-mono text-amber-200">domainSlug</code>, <code className="font-mono text-amber-200">level</code>, and <code className="font-mono text-amber-200">categorySlug</code> are the canonical ancestors and must match the current node.
          </p>
          <pre className="text-[13px] text-blue-300/90 whitespace-pre font-mono leading-relaxed overflow-x-auto max-h-[400px] scrollbar-thin scrollbar-thumb-white/10">
            {getDynamicExample()}
          </pre>
        </div>
      </div>

      <div className="space-y-3">
        <Label className="text-sm font-medium text-foreground/80">{t('pasteJson')}</Label>
        <Textarea
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          className="bg-secondary/30 border-border/40 min-h-[180px] font-mono text-sm rounded-2xl focus-visible:ring-primary/50"
          placeholder='[ { "categorySlug": "variables", ... } ]'
        />
      </div>

      <Button 
        onClick={handleSave} 
        size="lg"
        className="w-full sm:w-auto bg-primary hover:bg-primary/90 gap-2 rounded-xl px-8 shadow-lg shadow-primary/20"
      >
        <Save className="w-4 h-4" />
        {t('saveJson')}
      </Button>
    </div>
  );
}
