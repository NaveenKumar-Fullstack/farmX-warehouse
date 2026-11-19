import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="text-[4rem] font-extrabold text-brand">404</p>
        <p className="text-[1.1rem] font-semibold">This page isn’t in the warehouse.</p>
        <Link href="/dashboard" className="mt-4 inline-block font-semibold text-brand hover:underline">
          Back to dashboard →
        </Link>
      </div>
    </div>
  );
}
