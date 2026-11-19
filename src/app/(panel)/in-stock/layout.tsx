/** In-stock Management pages share the prototype footer note. */
export default function InStockLayout({children}: {children: React.ReactNode}) {
  return (
    <>
      {children}
      <p className="mt-8 text-[0.8rem] text-ink-3">FarmX · UI/UX prototype · Illustrative data · Quantities in packs unless stated otherwise</p>
    </>
  );
}
