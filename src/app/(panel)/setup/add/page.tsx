'use client';
import Link from 'next/link';
import {ArrowLeft} from 'lucide-react';
import {AddWarehouseWizard} from '@/components/setup/AddWarehouseWizard';

export default function AddWarehousePage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/setup/storage" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
            <ArrowLeft size={13} /> Back to warehouses setup
          </Link>
          <h1 className="mt-2 text-[clamp(1.5rem,2.4vw,1.9rem)] font-semibold tracking-tight">Add Warehouse</h1>
          <p className="mt-0.5 text-[0.86rem] text-ink-3">Basic details, service area, storage layout, team and activation.</p>
        </div>
      </div>
      <AddWarehouseWizard />
    </div>
  );
}
