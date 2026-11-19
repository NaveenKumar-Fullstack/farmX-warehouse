import {ACCENT_OPTIONS, FONT_OPTIONS, FONT_SIZE_OPTIONS, SETTINGS_KEY} from '@/constants/theme';

/**
 * Inline script for <head>: applies saved size / accent / font before first paint,
 * so the page never flashes in the default style.
 */
export const settingsBootScript = `(function(){try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_KEY)})||'{}').state||{};var r=document.documentElement;var sizes=${JSON.stringify(Object.fromEntries(FONT_SIZE_OPTIONS.map(o => [o.id, o.px])))};var acc=${JSON.stringify(Object.fromEntries(ACCENT_OPTIONS.map(o => [o.id, [o.hex, o.deep, o.soft, o.softDark]])))};var fonts=${JSON.stringify(Object.fromEntries(FONT_OPTIONS.map(o => [o.id, o.cssVar])))};if(sizes[s.fontSize])r.style.setProperty('--base-size',sizes[s.fontSize]+'px');var a=acc[s.accent];if(a){r.style.setProperty('--brand',a[0]);r.style.setProperty('--brand-deep',a[1]);r.style.setProperty('--brand-soft-light',a[2]);r.style.setProperty('--brand-soft-dark',a[3]);}if(fonts[s.font])r.style.setProperty('--font-sans',fonts[s.font]+', ui-sans-serif, system-ui, sans-serif');if(s.density)r.dataset.density=s.density;}catch(e){}})();`;
