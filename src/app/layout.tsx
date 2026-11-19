import type {Metadata, Viewport} from 'next';
import {Inter, Manrope, Plus_Jakarta_Sans, Poppins} from 'next/font/google';
import {ThemeProvider} from 'next-themes';
import {SettingsApplier} from '@/components/SettingsApplier';
import {settingsBootScript} from '@/lib/bootScript';
import {Toaster} from '@/components/ui/Toaster';
import './globals.css';

// All selectable fonts (Settings → Appearance). Only the chosen one is used for text.
const inter = Inter({subsets: ['latin'], variable: '--font-inter', display: 'swap'});
const jakarta = Plus_Jakarta_Sans({subsets: ['latin'], variable: '--font-jakarta', display: 'swap', preload: false});
const manrope = Manrope({subsets: ['latin'], variable: '--font-manrope', display: 'swap', preload: false});
const poppins = Poppins({subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-poppins', display: 'swap', preload: false});

export const metadata: Metadata = {
  title: {default: 'FarmX Warehouse', template: '%s · FarmX Warehouse'},
  description: 'FarmX warehouse command center: stock, orders, gate, cold chain and SLA in one place.',
};

export const viewport: Viewport = {
  themeColor: [
    {media: '(prefers-color-scheme: light)', color: '#f6f7f9'},
    {media: '(prefers-color-scheme: dark)', color: '#0b0d11'},
  ],
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${jakarta.variable} ${manrope.variable} ${poppins.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{__html: settingsBootScript}} />
      </head>
      <body className="min-h-screen">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem storageKey="farmx.wms.theme" disableTransitionOnChange>
          <SettingsApplier />
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
