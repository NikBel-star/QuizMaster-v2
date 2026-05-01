import { useLanguage } from '@/lib/i18n.jsx';

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-border/40 py-4 mt-auto">
      <p className="text-center text-xs text-muted-foreground">
        {t('footer')}
      </p>
    </footer>
  );
}