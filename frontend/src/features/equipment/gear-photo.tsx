import { ImageOff } from 'lucide-react';
import Image from 'next/image';

interface GearPhotoProps {
  url: string | null | undefined;
  alt: string;
  /** Loads at once. Only for photos that are visible when the page opens. */
  eager?: boolean;
}

/** Fills its parent, which needs `relative` and a size. */
export function GearPhoto({ url, alt, eager }: GearPhotoProps) {
  if (!url) {
    return (
      <div className="absolute inset-0 grid place-items-center bg-muted text-muted-foreground">
        <ImageOff aria-hidden className="size-10" />
      </div>
    );
  }
  // The photo storage already makes it small, so Next.js does not have to.
  return (
    <Image
      src={url}
      alt={alt}
      fill
      unoptimized
      loading={eager ? 'eager' : 'lazy'}
      className="object-cover"
    />
  );
}
