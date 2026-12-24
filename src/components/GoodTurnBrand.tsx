import Link from "next/link";

interface GoodTurnBrandProps {
  href?: string;
  size?: "sm" | "md";
  showWordmark?: boolean;
}

export function GoodTurnMark({ size = 28 }: { size?: number }) {
  const height = Math.max(16, Math.round(size * 0.72));

  return (
    <img
      src="/assets/brand/goodturn-wordmark.png"
      alt="GoodTurn"
      style={{ height }}
      className="w-auto shrink-0 object-contain dark:invert"
    />
  );
}

export function GoodTurnBrand({
  href = "/",
  size = "md",
}: GoodTurnBrandProps) {
  const heightClass = size === "sm" ? "h-[20px]" : "h-[24px] sm:h-[27px]";

  return (
    <Link
      href={href}
      aria-label="GoodTurn"
      className="inline-flex shrink-0 items-center transition-opacity hover:opacity-85"
    >
      <img
        src="/assets/brand/goodturn-wordmark.png"
        alt="GoodTurn"
        className={`${heightClass} w-auto object-contain dark:invert`}
      />
    </Link>
  );
}
