import Link from "next/link";
import Image from "next/image";

interface GoodTurnBrandProps {
  href?: string;
  size?: "sm" | "md";
  showWordmark?: boolean;
}

export function GoodTurnMark({ size = 28 }: { size?: number }) {
  const radius = Math.max(6, Math.round(size * 0.24));

  return (
    <span
      className="relative inline-flex shrink-0 overflow-hidden bg-[#0E0E0F] ring-1 ring-black/10 dark:ring-white/15"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
      }}
    >
      <Image
        src="/goodturn-logo.jpg"
        alt="GoodTurn"
        width={size}
        height={size}
        className="h-full w-full object-cover"
        priority
      />
    </span>
  );
}

export function GoodTurnBrand({
  href = "/",
  size = "md",
  showWordmark = true,
}: GoodTurnBrandProps) {
  const iconSize = size === "sm" ? 24 : 30;
  const textSize = size === "sm" ? "text-[15px]" : "text-[17px]";

  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-2.5 text-zinc-900 dark:text-zinc-50 transition-opacity hover:opacity-90"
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
