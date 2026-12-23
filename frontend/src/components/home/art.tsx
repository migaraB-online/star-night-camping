/** Small drawings for the homepage. They are decoration, so screen readers skip them. */
interface ArtProps {
  className?: string;
}

export function TentArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox="0 0 220 130" aria-hidden>
      <path d="M8 122C40 84 66 40 110 12c44 28 70 72 102 110z" fill="#8d9ea5" />
      <path d="M110 12c44 28 70 72 102 110h-62C142 78 130 42 110 12z" fill="#2a465c" />
      <path d="M110 12C94 44 84 82 78 122h56C132 82 124 44 110 12z" fill="#eef4f6" />
      <path d="M110 12c-7 36-9 74-8 110H78C84 82 94 44 110 12z" fill="#c3d3da" />
      <path
        d="M110 12v-8M8 122l-7 5M212 122l7 5"
        stroke="#8d9ea5"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TukTukArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox="20 8 236 164" aria-hidden>
      <path d="M206 44h20l9 58h-29z" fill="#2a465c" />
      <path d="M213 56h9l4 26h-13z" fill="#c3d3da" />
      <path d="M92 40L72 96h34l8-56z" fill="#eef4f6" />
      <path
        d="M92 40L72 96h7l20-56zM112 40l-8 56h7l8-56zM150 42h7v62h-7zM202 42h8v62h-8z"
        fill="#8d9ea5"
      />
      <path
        d="M119 104c0-8 3-12 9-12h10c5 0 7-5 6-14h7v56h-32zM166 112h30c5 0 6-6 5-34h9v56h-44z"
        fill="#5b7687"
      />
      <path d="M80 44c5-16 16-24 34-24h84c20 0 30 9 33 28l1 6H86z" fill="#8d9ea5" />
      <path d="M83 38c6-12 16-18 31-18h84c13 0 22 4 27 12H122c-16 0-28 2-39 6z" fill="#c3d3da" />
      <path
        d="M72 94h40v38h46v14H92c-3-12-12-20-26-20-9 0-17 3-23 9 2-18 13-33 29-41z"
        fill="#316d92"
      />
      <path d="M72 94h40v7H64c2-3 5-5 8-7z" fill="#8fc0dc" />
      <path
        d="M158 146v-26c0-9 5-14 13-14h64c8 10 11 26 8 40h-20a23 23 0 0 0-46 0z"
        fill="#316d92"
      />
      <path d="M171 106h64c2 2 4 5 5 8h-81c2-5 6-8 12-8z" fill="#8fc0dc" />
      <circle cx="60" cy="112" r="7.5" fill="#fff" />
      <path d="M70 118l-6 30" stroke="#8d9ea5" strokeWidth="5" strokeLinecap="round" />
      <g fill="#010508">
        <circle cx="64" cy="149" r="18" />
        <circle cx="200" cy="149" r="18" />
      </g>
      <g fill="#8d9ea5">
        <circle cx="64" cy="149" r="7" />
        <circle cx="200" cy="149" r="7" />
      </g>
    </svg>
  );
}

export function FireArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox="0 0 160 170" aria-hidden>
      <path
        d="M80 8c8 30 42 44 42 86 0 28-18 46-42 46s-42-18-42-46c0-20 12-30 18-44 4 10 8 14 14 16C72 46 70 28 80 8z"
        fill="#8fc0dc"
      />
      <path
        d="M82 56c4 20 22 28 22 52 0 18-10 30-24 30s-24-12-24-28c0-12 8-18 12-26 3 6 5 8 8 9 2-12 1-24 6-37z"
        fill="#eef4f6"
      />
      <path
        d="M18 146l124 18M142 146L18 164"
        stroke="#8d9ea5"
        strokeWidth="13"
        strokeLinecap="round"
      />
    </svg>
  );
}
