import {redirect} from 'next/navigation';

/** The QR label module starts at the queue (W7.01); old links to /qr-label land there. */
export default function QrLabelIndex() {
  redirect('/qr-label/queue');
}
