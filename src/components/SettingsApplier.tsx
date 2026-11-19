'use client';
import {useEffect} from 'react';
import {ACCENT_OPTIONS, FONT_OPTIONS, FONT_SIZE_OPTIONS} from '@/constants/theme';
import {useSettings} from '@/store';

/** Writes the Appearance settings onto <html> as CSS variables / data attributes. */
export function SettingsApplier() {
  const {font, fontSize, accent, density, reduceMotion} = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    const f = FONT_OPTIONS.find(o => o.id === font) ?? FONT_OPTIONS[0];
    const s = FONT_SIZE_OPTIONS.find(o => o.id === fontSize) ?? FONT_SIZE_OPTIONS[1];
    const a = ACCENT_OPTIONS.find(o => o.id === accent) ?? ACCENT_OPTIONS[0];
    root.style.setProperty('--font-sans', `${f.cssVar}, ui-sans-serif, system-ui, sans-serif`);
    root.style.setProperty('--base-size', `${s.px}px`);
    root.style.setProperty('--brand', a.hex);
    root.style.setProperty('--brand-deep', a.deep);
    root.style.setProperty('--brand-soft-light', a.soft);
    root.style.setProperty('--brand-soft-dark', a.softDark);
    root.dataset.density = density;
    root.dataset.motion = reduceMotion ? 'reduce' : 'full';
  }, [font, fontSize, accent, density, reduceMotion]);
  return null;
}
