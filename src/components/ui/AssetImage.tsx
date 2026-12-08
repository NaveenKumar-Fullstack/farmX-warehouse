import Image from 'next/image';
import {ASSETS, type AssetKey} from '@/constants/assets';

/** A Figma image from `public/` (see constants/assets.ts), sized by its intrinsic ratio. */
export function AssetImage({name, className, priority, sizes}: {name: AssetKey; className?: string; priority?: boolean; sizes?: string}) {
  const a = ASSETS[name];
  return <Image src={a.src} width={a.w} height={a.h} alt={a.alt} className={className} priority={priority} sizes={sizes} draggable={false} />;
}
