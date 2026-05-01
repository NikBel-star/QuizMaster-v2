import React from 'react';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Sunset, RotateCw } from 'lucide-react';
import { useTheme } from '@/lib/useTheme';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';

export default function ThemeCustomizer() {
  const { theme, update } = useTheme();

  return (
    <div className="space-y-6">
      {/* Background From Color */}
      <div className="space-y-2">
        <Label className="flex items-center gap-2">
          <Sunset className="w-4 h-4" />
          Background From
        </Label>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={theme.bgFrom || '#131829'}
            onChange={(e) => update({ bgFrom: e.target.value })}
            className="w-10 h-10 rounded-lg cursor-pointer border border-border/60 bg-secondary p-0.5"
          />
          <span className="text-sm text-muted-foreground font-mono">{theme.bgFrom || '#131829'}</span>
        </div>
      </div>

      {/* Background To Color */}
      <div className="space-y-2">
        <Label className="flex items-center gap-2">
          <Sunset className="w-4 h-4" />
          Background To
        </Label>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={theme.bgTo || '#1a1f33'}
            onChange={(e) => update({ bgTo: e.target.value })}
            className="w-10 h-10 rounded-lg cursor-pointer border border-border/60 bg-secondary p-0.5"
          />
          <span className="text-sm text-muted-foreground font-mono">{theme.bgTo || '#1a1f33'}</span>
        </div>
      </div>

      {/* Gradient Angle */}
      <div className="space-y-3">
        <Label className="flex items-center gap-2">
          <RotateCw className="w-4 h-4" />
          Gradient Angle — {theme.angle}°
        </Label>
        <Slider
          min={0}
          max={360}
          step={5}
          value={[theme.angle]}
          onValueChange={([val]) => update({ angle: val })}
          className="w-full"
        />
      </div>

      <Button
        className="w-full gap-2 mt-2"
        onClick={() => toast.success('თემა შენახულია!')}
      >
        <Check className="w-4 h-4" />
        შენახვა
      </Button>
    </div>
  );
}