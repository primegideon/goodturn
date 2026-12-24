"use client";

export function EmptyFeedArtwork() {
  return (
    <div
      className="relative mx-auto flex h-[132px] w-[164px] items-center justify-center select-none"
      aria-hidden="true"
    >
      {/* Soft warm backdrop blob */}
      <div className="absolute h-[104px] w-[124px] rounded-[34px] bg-[#EFECE4] -rotate-6 dark:bg-[#1E1916]" />

      <svg
        viewBox="0 0 164 132"
        className="relative z-10 h-[132px] w-[164px]"
        fill="none"
      >
        {/* Tiny lime star sparkle top-right */}
        <path
          d="M126 16C127.6 25.4 131.6 29.4 141 31C131.6 32.6 127.6 36.6 126 46C124.4 36.6 120.4 32.6 111 31C120.4 29.4 124.4 25.4 126 16Z"
          fill="#D8F944"
          stroke="#111111"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Secondary tiny star left */}
        <path
          d="M28 74C29.1 79.4 31.6 81.9 37 83C31.6 84.1 29.1 86.6 28 92C26.9 86.6 24.4 84.1 19 83C24.4 81.9 26.9 79.4 28 74Z"
          fill="#FF4B1F"
          stroke="#111111"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Tilted campus favor pass ticket */}
        <g transform="rotate(-7 78 68)">
          {/* Hard sticker offset shadow */}
          <rect
            x="40"
            y="38"
            width="84"
            height="68"
            rx="16"
            fill="#111111"
          />
          <rect
            x="36"
            y="34"
            width="84"
            height="68"
            rx="16"
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth="3.2"
          />
          {/* Orange top stripe */}
          <path
            d="M36 50C36 41.1634 43.1634 34 52 34H104C112.837 34 120 41.1634 120 50V56H36V50Z"
            fill="#FF4B1F"
            stroke="#111111"
            strokeWidth="3.2"
          />
          {/* Ticket notch dots */}
          <circle cx="52" cy="45" r="3" fill="#FFFFFF" />
          <circle cx="62" cy="45" r="3" fill="#D8F944" />
          {/* Relaxed winking smile */}
          <path
            d="M60 72C60 69.5 62 67.5 64.5 67.5C67 67.5 69 69.5 69 72"
            stroke="#111111"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="88" cy="70.5" r="3.4" fill="#111111" />
          <path
            d="M66 83C70.5 89 85.5 89 90 83"
            stroke="#111111"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Little lime cheek sticker */}
          <circle cx="55" cy="78" r="4" fill="#D8F944" />
          <circle cx="97" cy="78" r="4" fill="#D8F944" />
        </g>

        {/* Bottom-right floating lime coffee cup / bolt coin */}
        <g transform="translate(108 76) rotate(12)">
          <circle cx="2" cy="2" r="20" fill="#111111" />
          <circle
            cx="0"
            cy="0"
            r="20"
            fill="#D8F944"
            stroke="#111111"
            strokeWidth="3"
          />
          <path
            d="M2 -10L-6 2H1L-2 10L7 -2H0L2 -10Z"
            fill="#111111"
            stroke="#111111"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}

export function EmptyRequestsArtwork() {
  return (
    <div
      className="relative mx-auto flex h-[132px] w-[164px] items-center justify-center select-none"
      aria-hidden="true"
    >
      <div className="absolute h-[106px] w-[112px] rounded-[34px] bg-[#EFECE4] rotate-6 dark:bg-[#1E1916]" />

      <svg
        viewBox="0 0 164 132"
        className="relative z-10 h-[132px] w-[164px]"
        fill="none"
      >
        {/* Top-left sparkle */}
        <path
          d="M36 18C37.4 25.8 40.8 29.2 48.6 30.6C40.8 32 37.4 35.4 36 43.2C34.6 35.4 31.2 32 23.4 30.6C31.2 29.2 34.6 25.8 36 18Z"
          fill="#D8F944"
          stroke="#111111"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />

        {/* Tilted blank request clipboard */}
        <g transform="rotate(-6 80 70)">
          <rect
            x="48"
            y="26"
            width="68"
            height="84"
            rx="14"
            fill="#111111"
          />
          <rect
            x="44"
            y="22"
            width="68"
            height="84"
            rx="14"
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth="3.2"
          />
          {/* Clip */}
          <rect
            x="64"
            y="14"
            width="28"
            height="16"
            rx="6"
            fill="#D8F944"
            stroke="#111111"
            strokeWidth="3"
          />
          {/* Friendly blank lines */}
          <rect x="58" y="46" width="38" height="6" rx="3" fill="#111111" />
          <rect x="58" y="60" width="28" height="5" rx="2.5" fill="#D5D0C5" />
          <rect x="58" y="72" width="34" height="5" rx="2.5" fill="#D5D0C5" />
          <rect x="58" y="86" width="20" height="8" rx="4" fill="#D8F944" stroke="#111111" strokeWidth="2.2" />
        </g>

        {/* Bold orange pencil overlapping bottom right */}
        <g transform="translate(114 66) rotate(32)">
          <rect x="-8" y="-34" width="20" height="52" rx="4" fill="#111111" />
          <rect
            x="-12"
            y="-36"
            width="20"
            height="50"
            rx="4"
            fill="#FF4B1F"
            stroke="#111111"
            strokeWidth="3"
          />
          {/* Pencil eraser */}
          <rect
            x="-12"
            y="-44"
            width="20"
            height="12"
            rx="4"
            fill="#FFD4C7"
            stroke="#111111"
            strokeWidth="3"
          />
          {/* Tip */}
          <path
            d="M-12 14L-2 30L8 14H-12Z"
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M-5.5 24.5L-2 30L1.5 24.5H-5.5Z" fill="#111111" />
        </g>

        {/* Tiny orange sparkle right */}
        <path
          d="M138 22C139 26.8 141.2 29 146 30C141.2 31 139 33.2 138 38C137 33.2 134.8 31 130 30C134.8 29 137 26.8 138 22Z"
          fill="#FF4B1F"
          stroke="#111111"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function EmptyChatsArtwork({ variant = "active" }: { variant?: "active" | "closed" | "thread" }) {
  return (
    <div
      className="relative mx-auto flex h-[126px] w-[168px] items-center justify-center select-none"
      aria-hidden="true"
    >
      <div className="absolute h-[98px] w-[132px] rounded-[34px] bg-[#EFECE4] rotate-3 dark:bg-[#1E1916]" />

      <svg
        viewBox="0 0 168 126"
        className="relative z-10 h-[126px] w-[168px]"
        fill="none"
      >
        {/* Back speech bubble */}
        <g transform="rotate(8 106 48)">
          <path
            d="M72 24H128C135.7 24 142 30.3 142 38V62C142 69.7 135.7 76 128 76H118L121 90L104 76H72C64.3 76 58 69.7 58 62V38C58 30.3 64.3 24 72 24Z"
            fill={variant === "closed" ? "#D5D0C5" : "#D8F944"}
            stroke="#111111"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <rect x="76" y="42" width="44" height="6" rx="3" fill="#111111" />
          <rect x="76" y="54" width="28" height="5" rx="2.5" fill="#111111" opacity="0.55" />
        </g>

        {/* Front speech bubble */}
        <g transform="rotate(-6 64 72)">
          <path
            d="M28 46H90C97.7 46 104 52.3 104 60V84C104 91.7 97.7 98 90 98H48L32 112L35 98H28C20.3 98 14 91.7 14 84V60C14 52.3 20.3 46 28 46Z"
            fill="#111111"
            transform="translate(4 4)"
          />
          <path
            d="M28 46H90C97.7 46 104 52.3 104 60V84C104 91.7 97.7 98 90 98H48L32 112L35 98H28C20.3 98 14 91.7 14 84V60C14 52.3 20.3 46 28 46Z"
            fill={variant === "closed" ? "#FFFFFF" : "#FF4B1F"}
            stroke="#111111"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {variant === "closed" ? (
            <>
              <rect x="50" y="69" width="18" height="14" rx="4" fill="#D8F944" stroke="#111111" strokeWidth="2.6" />
              <path d="M54 69V65C54 62.2 56.2 60 59 60C61.8 60 64 62.2 64 65V69" stroke="#111111" strokeWidth="2.6" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="42" cy="72" r="5" fill="#FFFFFF" stroke="#111111" strokeWidth="2.4" />
              <circle cx="59" cy="72" r="5" fill="#D8F944" stroke="#111111" strokeWidth="2.4" />
              <circle cx="76" cy="72" r="5" fill="#FFFFFF" stroke="#111111" strokeWidth="2.4" />
            </>
          )}
        </g>

        {/* Sparkle star */}
        <path
          d="M28 16C29.3 22.8 32.2 25.7 39 27C32.2 28.3 29.3 31.2 28 38C26.7 31.2 23.8 28.3 17 27C23.8 25.7 26.7 22.8 28 16Z"
          fill={variant === "closed" ? "#FF4B1F" : "#D8F944"}
          stroke="#111111"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function EmptyProfileArtwork({ tab }: { tab: "posted" | "helped" | "completed" }) {
  return (
    <div
      className="relative mx-auto flex h-[126px] w-[160px] items-center justify-center select-none"
      aria-hidden="true"
    >
      <div className="absolute h-[98px] w-[122px] rounded-[34px] bg-[#EFECE4] -rotate-6 dark:bg-[#1E1916]" />

      <svg
        viewBox="0 0 160 126"
        className="relative z-10 h-[126px] w-[160px]"
        fill="none"
      >
        {/* Main tilted badge card */}
        <g transform="rotate(5 80 65)">
          <rect
            x="40"
            y="26"
            width="86"
            height="78"
            rx="18"
            fill="#111111"
          />
          <rect
            x="36"
            y="22"
            width="86"
            height="78"
            rx="18"
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth="3.2"
          />
          {/* Badge medallion */}
          <circle
            cx="79"
            cy="56"
            r="20"
            fill={tab === "completed" ? "#D8F944" : tab === "helped" ? "#FF4B1F" : "#D8F944"}
            stroke="#111111"
            strokeWidth="3"
          />
          {tab === "completed" ? (
            <path
              d="M70 56L76.5 62.5L89 49.5"
              stroke="#111111"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : tab === "helped" ? (
            <path
              d="M80 45L72 58H79L76 67L86 54H79L80 45Z"
              fill="#FFFFFF"
              stroke="#111111"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d="M79 47V65M70 56H88"
              stroke="#111111"
              strokeWidth="4"
              strokeLinecap="round"
            />
          )}
          <rect x="57" y="84" width="44" height="6" rx="3" fill="#D5D0C5" />
        </g>

        {/* Floating lime star */}
        <path
          d="M28 24C29.4 31.2 32.8 34.6 40 36C32.8 37.4 29.4 40.8 28 48C26.6 40.8 23.2 37.4 16 36C23.2 34.6 26.6 31.2 28 24Z"
          fill="#FF4B1F"
          stroke="#111111"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Tiny right sparkle */}
        <circle cx="134" cy="92" r="7" fill="#D8F944" stroke="#111111" strokeWidth="2.6" />
      </svg>
    </div>
  );
}
