import Link from "next/link";

interface GoodTurnBrandProps {
  href?: string;
}

export function GoodTurnBrand({ href = "/" }: GoodTurnBrandProps) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/40 rounded-md"
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-teal-700"
      >
        <path
          d="M7 8.5A5.5 5.5 0 0 1 17.2 6.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M17 15.5A5.5 5.5 0 0 1 6.8 17.5"
          stroke="#18181B"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="17.5" cy="7.5" r="1.75" fill="currentColor" />
        <circle cx="6.5" cy="16.5" r="1.75" fill="#18181B" />
      </svg>
      <span className="text-[17px] font-semibold tracking-[-0.02em]">
        GoodTurn
      </span>
    </Link>
  );
}
