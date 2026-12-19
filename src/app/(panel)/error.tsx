'use client';
import {useEffect} from 'react';
import {ScreenError} from '@/components/ui/ScreenError';

export default function PanelError({error, reset}: {error: Error & {digest?: string}; reset: () => void}) {
  useEffect(() => console.error(error), [error]);
  return <ScreenError reset={reset} digest={error.digest} />;
}
