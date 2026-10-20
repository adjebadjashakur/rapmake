export function BrandMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="2" y="2" width="44" height="44" rx="15" fill="currentColor" />
      <path
        d="M17 11.5h10.5L35 19v17.5H17a4 4 0 0 1-4-4v-17a4 4 0 0 1 4-4Z"
        stroke="white"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M27 12v7h7"
        stroke="white"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M19 25h10M19 30h10"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="m34.5 8 .8 2.3 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.3Z"
        fill="#F5C96B"
      />
    </svg>
  );
}
