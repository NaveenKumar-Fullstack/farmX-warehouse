/**
 * ============================================================================
 * FARMX WAREHOUSE — DESIGN CONSTANTS (colours, fonts, sizes)
 * ============================================================================
 * Colours used in JS (charts, SVG illustrations) live here. The same palette is
 * mirrored as CSS variables in `src/app/globals.css` (light + dark), which is
 * what Tailwind classes use. Change a colour in both places.
 */

export const BRAND = {
  orange: '#FF4A12',
  orangeDeep: '#E23200',
  orangeSoft: '#FFF1EA',
  gradient: 'linear-gradient(135deg, #FF6A2B 0%, #FF3B0B 100%)',
} as const;

/** Semantic chart / status colours (same in light and dark). */
export const CHART = {
  green: '#10B981',
  greenDark: '#059669',
  orange: '#F97316',
  blue: '#2563EB',
  sky: '#06B6D4',
  purple: '#8B5CF6',
  amber: '#F59E0B',
  red: '#DC2626',
  grey: '#94A3B8',
  track: 'var(--track)',
} as const;

export type StatusTone = 'green' | 'orange' | 'blue' | 'purple' | 'amber' | 'red' | 'grey' | 'sky';

/** Font families the user can pick in Settings (loaded with next/font in the root layout). */
export const FONT_OPTIONS = [
  {id: 'inter', label: 'Inter', cssVar: 'var(--font-inter)'},
  {id: 'jakarta', label: 'Plus Jakarta Sans', cssVar: 'var(--font-jakarta)'},
  {id: 'manrope', label: 'Manrope', cssVar: 'var(--font-manrope)'},
  {id: 'poppins', label: 'Poppins', cssVar: 'var(--font-poppins)'},
  {id: 'system', label: 'System default', cssVar: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'},
] as const;
export type FontId = (typeof FONT_OPTIONS)[number]['id'];

/** Base text size (root font-size; every rem-based size in the panel scales with it). */
export const FONT_SIZE_OPTIONS = [
  {id: 'sm', label: 'Small', px: 13},
  {id: 'md', label: 'Default', px: 14},
  {id: 'lg', label: 'Large', px: 15.5},
  {id: 'xl', label: 'Extra large', px: 17},
] as const;
export type FontSizeId = (typeof FONT_SIZE_OPTIONS)[number]['id'];

/** Accent colour choices (replace the brand orange across buttons, active nav, highlights). */
export const ACCENT_OPTIONS = [
  {id: 'orange', label: 'FarmX Orange', hex: '#FF4A12', deep: '#E23200', soft: '#FFF1EA', softDark: '#3A1A0E'},
  {id: 'green', label: 'Field Green', hex: '#10B981', deep: '#047857', soft: '#E7F8F1', softDark: '#0F2E24'},
  {id: 'blue', label: 'Cold-chain Blue', hex: '#2563EB', deep: '#1D4ED8', soft: '#EAF0FF', softDark: '#14213F'},
  {id: 'purple', label: 'Vendor Purple', hex: '#7C3AED', deep: '#6D28D9', soft: '#F2ECFF', softDark: '#241A3D'},
] as const;
export type AccentId = (typeof ACCENT_OPTIONS)[number]['id'];

export const DENSITY_OPTIONS = [
  {id: 'comfortable', label: 'Comfortable'},
  {id: 'compact', label: 'Compact'},
] as const;
export type DensityId = (typeof DENSITY_OPTIONS)[number]['id'];

/** localStorage key for Appearance settings (read by the pre-paint boot script too). */
export const SETTINGS_KEY = 'farmx.wms.settings';
