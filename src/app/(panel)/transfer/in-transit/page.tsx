'use client';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {TRANSFER_FLOW} from '@/components/transfer/TransferFlow';
import {TransferRegister} from '@/components/transfer/TransferRegister';

const TABS = [
  {key: 'IN_TRANSIT', label: 'In transit'},
  {key: 'PARTIALLY_RECEIVED', label: 'Partially received'},
  {key: 'READY', label: 'Ready to ship'},
  {key: 'PICKING', label: 'Picking'},
] as const;

export default function InTransitTransfersPage() {
  return (
    <GFPage cfg={TRANSFER_FLOW} slug="in-transit" section="In-transit Transfers" sectionSub="Track transfer stages and receiving confirmation. Open a row for its timeline.">
      <GFCard title="Transfer history">
        <TransferRegister tabs={TABS} empty="No transfers at this stage." />
      </GFCard>
    </GFPage>
  );
}
