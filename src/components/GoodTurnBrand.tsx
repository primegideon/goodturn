import Link from "next/link";

interface GoodTurnBrandProps {
  href?: string;
  size?: "sm" | "md";
  showWordmark?: boolean;
}

export function GoodTurnMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Outer squircle frame matching Concept B */}
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="12"
        fill="#FFFFFF"
        stroke="#18181B"
        strokeWidth="1.75"
      />

      {/* Base weave in -45deg (Obsidian) and +45deg (Teal) */}
      <g transform="translate(24 24)">
        {/* Teal loop (+45deg) */}
        <g transform="rotate(-45)">
          <rect
            x="-15"
            y="-7.5"
            width="30"
            height="15"
            rx="7.5"
            stroke="#0F766E"
            strokeWidth="4.4"
          />
        </g>

        {/* Obsidian loop (-45deg) */}
        <g transform="rotate(45)">
          <rect
            x="-15"
            y="-7.5"
            width="30"
            height="15"
            rx="7.5"
            stroke="#18181B"
            strokeWidth="4.4"
          />
        </g>

        {/* Overpass bridges to create the exact alternating weave */}
        {/* Bridge 1 & 2: Teal passes OVER Obsidian at left-center & right-center */}
        <g transform="rotate(-45)">
          <line
            x1="-10.5"
            y1="-7.5"
            x2="-3.5"
            y2="-7.5"
            stroke="#FFFFFF"
            strokeWidth="7.4"
            strokeLinecap="butt"
          />
          <line
            x1="-11.5"
            y1="-7.5"
            x2="-2.5"
            y2="-7.5"
            stroke="#0F766E"
            strokeWidth="4.4"
            strokeLinecap="round"
          />
          <line
            x1="3.5"
            y1="7.5"
            x2="10.5"
            y2="7.5"
            stroke="#FFFFFF"
            strokeWidth="7.4"
            strokeLinecap="butt"
          />
          <line
            x1="2.5"
            y1="7.5"
            x2="11.5"
            y2="7.5"
            stroke="#0F766E"
            strokeWidth="4.4"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}

export function GoodTurnBrand({
  href = "/",
  size = "md",
  showWordmark = true,
}: GoodTurnBrandProps) {
  const iconSize = size === "sm" ? 22 : 28;
  const textSize = size === "sm" ? "text-[15px]" : "text-[17px]";

  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 text-zinc-900 transition-opacity hover:opacity-90"
    >
      <GoodTurnMark size={iconSize} />
      {showWordmark && (
        <span className={`${textSize} font-semibold tracking-[-0.025em]`}>
          GoodTurn
        </span>
      )}
    </Link>
  );
}
