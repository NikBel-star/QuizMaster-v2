import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Save, Trash2, Copy, Check, AlertCircle, Code2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  saveCustomFillBlankQuestion,
  getCustomFillBlankQuestions,
  deleteCustomFillBlankQuestion,
} from '@/api/quiz';
import { validateFillBlankQuestionBatch, validateQuizHierarchy } from '@/lib/questionValidation';
import { parseQuizFromWire } from '@/lib/schema';
import { getQuizBankDocument } from '@/api/quiz';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCategoryQuestionCounts } from '@/lib/quizData';
import { useLanguage } from '@/lib/i18n.jsx';
import { getCategories } from '@/api/categories';

export default function FillBlankJsonEditor({ onSave, nodeSlug }) {
  const { t } = useLanguage();
  const [json, setJson] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copied, setCopied] = useState(false);
  const [customQs, setCustomQs] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('objects');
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

  const getDynamicExample = () => {
    return JSON.stringify(
      [
        {
          type: 'fill-blank',
          domainSlug: nodeSlug || 'javascript',
          level: selectedDifficulty,
          categorySlug: selectedCategory,
          codeSnippet: selectedCategory === 'objects' 
            ? "const car = { brand: 'Toyota', year: 2020 };"
            : "let x = 10; x = x + 5;",
          instruction: {
            en: selectedCategory === 'objects' ? "Complete the code to log the car's brand." : "Fill the blank to update x.",
            ka: selectedCategory === 'objects' ? "შეავსეთ კოდი მანქანის ბრენდის გამოსატანად." : "შეავსეთ ცვლადის მნიშვნელობის გასაახლებლად.",
            ru: selectedCategory === 'objects' ? "Завершите код для вывода марки машины." : "Заполните пропуск для обновления x."
          },
          template: selectedCategory === 'objects'
            ? "console.log( {{0}} . {{1}} );"
            : "x = {{0}} + {{1}} ;",
          answers: selectedCategory === 'objects' ? ['car', 'brand'] : ['x', '5'],
          wordBank: selectedCategory === 'objects' 
            ? ['car', 'brand', 'year', 'Toyota', 'log', 'const', 'obj', '2020']
            : ['x', '5', '10', 'y', 'z', 'let', 'const'],
          explanation: {
            en: selectedCategory === 'objects' ? "car.brand accesses the 'brand' property." : "Updating x by adding 5.",
            ka: selectedCategory === 'objects' ? "car.brand წვდება ობიექტის brand თვისებას." : "x-ის განახლება მასზე 5-ის მიმატებით.",
            ru: selectedCategory === 'objects' ? "car.brand обращается к свойству brand." : "Обновление x путем добавления 5."
          },
          requiredTier: 'free'
        },
      ],
      null,
      2
    );
  };

  const refresh = useCallback(async () => {
    const data = await getCustomFillBlankQuestions(nodeSlug);
    setCustomQs(data);
  }, [nodeSlug]);

  useEffect(() => { refresh(); }, [refresh]);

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

  const handleSave = async () => {
    setError('');
    setSuccess('');
    let parsed;
    let canonical;
    try {
      parsed = JSON.parse(json);
      if (!Array.isArray(parsed)) {
        setError('Expected an array of questions.');
        return;
      }
    } catch {
      setError('Invalid JSON — please check syntax.');
      return;
    }
    try {
      canonical = parsed.map((q) => parseQuizFromWire({ ...q, type: 'fill-blank' }));
      const allowedSlugs = categories.map((c) => c.slug);
      validateFillBlankQuestionBatch(canonical, allowedSlugs);
      validateQuizHierarchy(canonical, await getQuizBankDocument(nodeSlug));
    } catch (validationError) {
      setError(validationError.message);
      return;
    }

    for (const q of canonical) {
      await saveCustomFillBlankQuestion({
        ...q,
        id: q.id || String(Date.now() + Math.random()),
      }, nodeSlug);
    }
    setSuccess(`${parsed.length} question(s) saved successfully!`);
    setJson('');
    refresh();
    setCategoryCounts(await getCategoryQuestionCounts(selectedDifficulty, nodeSlug));
    onSave?.();
  };

  const handleDelete = async (id) => {
    await deleteCustomFillBlankQuestion(id);
    refresh();
  };

  const handleCopyExample = () => {
    navigator.clipboard.writeText(getDynamicExample());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Dynamic Header with Selectors */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-violet-400" />
          <span className="text-sm font-semibold text-violet-300">JSON Format Guide</span>
        </div>
        
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={selectedDifficulty} onValueChange={setSelectedDifficulty}>
            <SelectTrigger className="w-[150px] h-9 bg-secondary/50 border-violet-500/20 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="beginner" className="text-xs">{t('beginner')}</SelectItem>
              <SelectItem value="intermediate" className="text-xs">{t('intermediate')}</SelectItem>
              <SelectItem value="advanced" className="text-xs">{t('advanced')}</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-[130px] h-9 bg-secondary/50 border-violet-500/20 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map(cat => (
                <SelectItem key={cat.slug} value={cat.slug} className="text-xs" rightSlot={categoryCounts[cat.slug] ?? 0}>
                  {t(cat.slug) || cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleCopyExample}
            className="h-9 gap-1.5 bg-violet-500/10 border-violet-500/20 hover:bg-violet-500/20 text-violet-300 text-xs"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy Example'}
          </Button>
        </div>
      </div>

      {/* Code Area */}
      <div className="rounded-2xl border border-violet-500/20 bg-[#0d1117] p-4 shadow-inner">
        <p className="mb-3 text-xs text-violet-300/80">
          Stable fields stay fixed: <code className="font-mono text-violet-200">template</code>, <code className="font-mono text-violet-200">answers</code>, <code className="font-mono text-violet-200">wordBank</code>, and <code className="font-mono text-violet-200">instruction</code> are checked before save. <code className="font-mono text-violet-200">domainSlug</code>, <code className="font-mono text-violet-200">level</code>, and <code className="font-mono text-violet-200">categorySlug</code> are the canonical ancestors and must match the current node.
        </p>
        <pre className="text-xs font-mono text-blue-300/90 overflow-x-auto leading-relaxed whitespace-pre">
          {getDynamicExample()}
        </pre>
      </div>

      {/* Legend */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {[
          { field: 'domainSlug', desc: 'Domain (canonical ancestor)', req: true },
          { field: 'level', desc: 'beginner | intermediate | advanced', req: true },
          { field: 'categorySlug', desc: 'Category slug', req: true },
          { field: 'template', desc: 'Code with {{0}}, {{1}}', req: true },
          { field: 'answers', desc: 'Correct words (array)', req: true },
          { field: 'wordBank', desc: 'All selectable words', req: true },
          { field: 'instruction', desc: 'Text or {en, ka, ru}', req: true },
          { field: 'explanation', desc: 'Text or {en, ka, ru}', req: false },
        ].map(({ field, desc, req }) => (
          <div key={field} className="flex flex-col p-2 rounded-lg bg-secondary/20 border border-border/40">
            <code className="text-[10px] font-bold text-violet-400 mb-1">{field}{req ? '*' : ''}</code>
            <span className="text-[10px] text-muted-foreground leading-tight">{desc}</span>
          </div>
        ))}
      </div>

      {/* Input area */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-foreground/80">Paste your JSON here</label>
        <textarea
          value={json}
          onChange={(e) => { setJson(e.target.value); setError(''); setSuccess(''); }}
          placeholder={`[\n  {\n    "type": "fill-blank",\n    "template": "{{0}} x = {{1}};",\n    "domainSlug": "javascript",\n    "level": "beginner",\n    "categorySlug": "variables",\n    "instruction": { "en": "...", "ka": "...", "ru": "..." },\n    "answers": ["let", "5"],\n    "wordBank": ["let", "var", "const", "x", "5", "0"],\n    "explanation": { "en": "...", "ka": "...", "ru": "..." }\n  }\n]`}
          rows={8}
          className="w-full bg-secondary/30 border border-border/40 rounded-2xl px-4 py-3 font-mono text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-violet-500/40 resize-y"
        />
      </div>

      {/* Status messages */}
      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex items-start gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </motion.div>
        )}
        {success && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex items-center gap-2 text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-3">
            <Check className="w-4 h-4" />
            {success}
          </motion.div>
        )}
      </AnimatePresence>

      <Button
        onClick={handleSave}
        disabled={!json.trim()}
        className="w-full h-12 bg-violet-600 hover:bg-violet-500 text-white rounded-xl gap-2 font-bold shadow-lg shadow-violet-500/20 disabled:opacity-50"
      >
        <Save className="w-4 h-4" />
        Save Fill-in-the-Blank Questions
      </Button>

      {/* Saved items */}
      {customQs.length > 0 && (
        <div className="pt-4 border-t border-border/40">
          <h3 className="text-xs font-bold mb-4 text-muted-foreground uppercase tracking-widest flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            Saved Questions ({customQs.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {customQs.map((q) => (
              <motion.div
                key={q.id}
                layout
                className="flex items-start justify-between gap-3 p-4 rounded-xl border border-border/50 bg-secondary/20 hover:border-violet-500/30 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-mono text-violet-300 truncate mb-1">{q.template}</p>
                  <p className="text-[11px] text-muted-foreground line-clamp-1">
                    {typeof q.instruction === 'string' ? q.instruction : q.instruction?.en}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(q.id)}
                  className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
