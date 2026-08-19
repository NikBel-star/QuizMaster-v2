import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n.jsx';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Globe } from 'lucide-react';
import { motion } from 'framer-motion';
import ThemeCustomizer from '@/components/settings/ThemeCustomizer';
import { deleteQuizNode, ensureQuizNodeDefaults, getActiveQuizNodeSlug, normalizeQuizNodeSlug, setActiveQuizNodeSlug, upsertQuizNode } from '@/lib/quizNodes';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { deleteCategory, getCategories, saveCategory } from '@/api/categories';
import { normalizeCategorySlug } from '@/lib/quizCategories';

export default function SettingsPage() {
  const { t, lang, changeLang } = useLanguage();
  const navigate = useNavigate();
  const [nodes, setNodes] = useState([]);
  const [activeNodeSlug, setActiveNodeSlugState] = useState('javascript');
  const [newSlug, setNewSlug] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [categories, setCategories] = useState([]);
  const [newCategorySlug, setNewCategorySlug] = useState('');
  const [newCategoryLabel, setNewCategoryLabel] = useState('');

  useEffect(() => {
    const initialized = ensureQuizNodeDefaults();
    setNodes(initialized);
    setActiveNodeSlugState(getActiveQuizNodeSlug());
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadCategories = async () => {
      const list = await getCategories(activeNodeSlug);
      if (!cancelled) setCategories(list);
    };
    loadCategories();
    return () => {
      cancelled = true;
    };
  }, [activeNodeSlug]);

  const handleAddNode = () => {
    const slug = newSlug.trim();
    if (!slug) {
      toast.error('Slug is required');
      return;
    }

    const normalized = upsertQuizNode({ slug, label: newLabel });
    setNodes(normalized);
    setActiveNodeSlugState(normalizeQuizNodeSlug(slug));
    setActiveQuizNodeSlug(slug);
    setNewSlug('');
    setNewLabel('');
    toast.success('Node saved');
  };

  const handleDeleteNode = (slug) => {
    const next = deleteQuizNode(slug);
    setNodes(next);
    setActiveNodeSlugState(getActiveQuizNodeSlug());
    toast.success('Node deleted');
  };

  const handleAddCategory = async () => {
    const slug = normalizeCategorySlug(newCategorySlug);
    if (!slug) {
      toast.error('Category slug is required');
      return;
    }

    try {
      await saveCategory({ slug, label: newCategoryLabel }, activeNodeSlug);
      setCategories(await getCategories(activeNodeSlug));
      setNewCategorySlug('');
      setNewCategoryLabel('');
      toast.success('Category saved');
    } catch (error) {
      toast.error('Failed to save category');
    }
  };

  const handleDeleteCategory = async (slug) => {
    try {
      await deleteCategory(slug, activeNodeSlug);
      setCategories(await getCategories(activeNodeSlug));
      toast.success('Category deleted');
    } catch (error) {
      toast.error('Failed to delete category');
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-bold">{t('settings')}</h1>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        {/* Language */}
        <div className="bg-card border border-border/60 rounded-2xl p-6 shadow-xl">
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Globe className="w-4 h-4" />
              Language / ენა / Язык
            </Label>
            <Select value={lang} onValueChange={changeLang}>
              <SelectTrigger className="bg-secondary border-border/60 h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="ka">ქართული</SelectItem>
                <SelectItem value="ru">Русский</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Theme Customizer */}
        <div className="bg-card border border-border/60 rounded-2xl p-6 shadow-xl">
          <h2 className="text-sm font-semibold mb-5 text-muted-foreground uppercase tracking-wider">Appearance</h2>
          <ThemeCustomizer />
        </div>

        <div className="bg-card border border-border/60 rounded-2xl p-6 shadow-xl space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Nodes</h2>
            <p className="text-xs text-muted-foreground mt-2">
              Create local node slugs here, then pick the active one before starting a quiz.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-2">
              <Label>Slug</Label>
              <Input
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                placeholder="html"
              />
            </div>
            <div className="space-y-2">
              <Label>Label</Label>
              <Input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="HTML"
              />
            </div>
            <Button onClick={handleAddNode} className="w-full">
              Save Node
            </Button>
          </div>

          <div className="space-y-2">
            <Label>Active node</Label>
            <Select
              value={activeNodeSlug}
              onValueChange={(value) => {
                setActiveNodeSlugState(value);
                setActiveQuizNodeSlug(value);
                toast.success(`Active node set to ${value}`);
              }}
            >
              <SelectTrigger className="bg-secondary border-border/60 h-11">
                <SelectValue placeholder="Select node" />
              </SelectTrigger>
              <SelectContent>
                {nodes.map((node) => (
                  <SelectItem key={node.slug} value={node.slug}>
                    {node.label} ({node.slug})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="pt-2 border-t border-border/50 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Categories</h3>
              <p className="text-xs text-muted-foreground mt-2">
                Add categories only after selecting the target node.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-2">
                <Label>Category slug</Label>
                <Input
                  value={newCategorySlug}
                  onChange={(e) => setNewCategorySlug(e.target.value)}
                  placeholder="html-basics"
                />
              </div>
              <div className="space-y-2">
                <Label>Category label</Label>
                <Input
                  value={newCategoryLabel}
                  onChange={(e) => setNewCategoryLabel(e.target.value)}
                  placeholder="HTML Basics"
                />
              </div>
              <Button onClick={handleAddCategory} className="w-full">
                Save Category
              </Button>
            </div>

            <div className="space-y-2">
              <Label>Saved categories for {activeNodeSlug}</Label>
              <div className="space-y-2">
                {categories.map((category) => (
                  <div key={category.slug} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-secondary/40 px-3 py-2">
                    <div>
                      <p className="font-medium text-sm">{category.label}</p>
                      <p className="text-xs text-muted-foreground">{category.slug}</p>
                    </div>
                    {category.source !== 'builtin' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteCategory(category.slug)}
                        className="h-8"
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Saved nodes</Label>
            <div className="space-y-2">
              {nodes.map((node) => (
                <div key={node.slug} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-secondary/40 px-3 py-2">
                  <div>
                    <p className="font-medium text-sm">{node.label}</p>
                    <p className="text-xs text-muted-foreground">{node.slug}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {node.slug === activeNodeSlug && (
                      <span className="text-[10px] uppercase tracking-wider text-primary">Active</span>
                    )}
                    {node.slug !== 'javascript' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteNode(node.slug)}
                        className="h-8"
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
