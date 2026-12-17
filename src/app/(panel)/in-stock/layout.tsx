/** In-stock Management pages share one note on units. */
export default function InStockLayout({children}: {children: React.ReactNode}) {
  return (
    <>
      {children}
      <p className="mt-8 text-[0.8rem] text-ink-3">Quantities in packs unless stated otherwise</p>
    </>
  );
}
