import Link from 'next/link';
import { site } from '@/lib/site';

/** A simple mark until the client sends the real logo. */
export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 leading-tight font-bold sm:whitespace-nowrap"
    >
      <svg
        viewBox="0 0 28 24"
        className="w-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M2 22L14 4l12 18M9.5 22L14 14l4.5 8M14 4V1.5" />
      </svg>
      {site.name}
    </Link>
  );
}
