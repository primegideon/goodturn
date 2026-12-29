"use client";

/**
 * Editorial minimal line-art backdrop for password reset pages:
 * a continuous sinuous cord splitting into an unplugged plug & socket on the left
 * paired with crisp hollow circles and tilted cross marks around the canvas.
 */
export function ResetBackdropArt() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#F8F7F3] select-none"
    >
      {/* Left continuous unplugged cable spanning top edge to bottom edge */}
      <svg
        viewBox="0 0 380 900"
        fill="none"
        preserveAspectRatio="xMinYMid slice"
        className="absolute inset-y-0 left-[-46px] hidden h-full w-auto text-[#18181B] sm:left-[-24px] sm:block lg:left-0 xl:left-[1.5%]"
      >
        {/* Upper cord curving down from top edge into the top-right socket */}
        <path
          d="M 52 -10 C 85 75, 195 95, 222 185 C 242 252, 162 290, 178 342 C 188 374, 240 374, 260 400 C 272 415, 250 434, 224 446"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Lower cord curving out from the bottom-left plug down to the bottom edge */}
        <path
          d="M 150 492 C 122 504, 114 532, 134 552 C 154 572, 206 558, 222 586 C 242 622, 188 666, 200 726 C 212 786, 272 820, 276 912"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Socket (upper-right half) + spark ticks + Plug (lower-left half) */}
        <g transform="translate(187 469) rotate(-32)">
          {/* Right half: socket / receptacle */}
          <path
            d="M 18 -17 L 31 -17 C 39 -17, 45 -10, 45 0 C 45 10, 39 17, 31 17 L 18 17 Z"
            fill="currentColor"
          />
          <rect
            x="42"
            y="-7"
            width="10"
            height="14"
            rx="3.5"
            fill="currentColor"
          />
          {/* Subtle notch on mating face */}
          <rect x="13" y="-19" width="6" height="38" rx="2.5" fill="currentColor" />

          {/* Left half: male plug with two crisp prongs */}
          <path
            d="M -18 -17 L -31 -17 C -39 -17, -45 -10, -45 0 C -45 10, -39 17, -31 17 L -18 17 Z"
            fill="currentColor"
          />
          <rect
            x="-52"
            y="-7"
            width="10"
            height="14"
            rx="3.5"
            fill="currentColor"
          />
          <rect x="-19" y="-19" width="6" height="38" rx="2.5" fill="currentColor" />
          {/* Two prongs pointing toward the socket */}
          <rect x="-13" y="-10" width="12" height="4.8" rx="2" fill="currentColor" />
          <rect x="-13" y="5.2" width="12" height="4.8" rx="2" fill="currentColor" />

          {/* Crisp radiating spark ticks around the disconnect gap */}
          <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            {/* Upper burst */}
            <line x1="-14" y1="-30" x2="-19" y2="-41" />
            <line x1="0" y1="-33" x2="0" y2="-45" />
            <line x1="14" y1="-30" x2="19" y2="-41" />
            <line x1="27" y1="-26" x2="36" y2="-33" />
            <line x1="-27" y1="-26" x2="-36" y2="-33" />
            {/* Lower burst */}
            <line x1="-14" y1="30" x2="-19" y2="41" />
            <line x1="0" y1="33" x2="0" y2="45" />
            <line x1="14" y1="30" x2="19" y2="41" />
            <line x1="27" y1="26" x2="36" y2="33" />
            <line x1="-27" y1="26" x2="-36" y2="33" />
          </g>
        </g>
      </svg>

      {/* Mobile subtle top-left corner cord accent */}
      <svg
        viewBox="0 0 180 180"
        fill="none"
        className="absolute -left-5 -top-4 h-[145px] w-[145px] text-[#18181B] sm:hidden"
      >
        <path
          d="M 38 -8 C 46 38, 108 52, 102 98 C 98 128, 66 138, 52 162"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="138" cy="48" r="14" stroke="currentColor" strokeWidth="2.8" />
      </svg>

      {/* Scattered minimal hollow circles (always mathematically round) */}
      {/* Large hollow circle — upper right */}
      <svg
        viewBox="0 0 100 100"
        fill="none"
        className="absolute right-[7%] top-[10%] h-[58px] w-[58px] text-[#18181B] sm:right-[10%] sm:top-[16%] sm:h-[82px] sm:w-[82px] lg:right-[12%] lg:top-[18%] lg:h-[94px] lg:w-[94px]"
      >
        <circle cx="50" cy="50" r="44" stroke="currentColor" strokeWidth="5.2" />
      </svg>

      {/* Small hollow circle — mid-upper right */}
      <svg
        viewBox="0 0 44 44"
        fill="none"
        className="absolute right-[21%] top-[33%] hidden h-[34px] w-[34px] text-[#18181B] lg:block xl:right-[25%] xl:top-[35%] xl:h-[38px] xl:w-[38px]"
      >
        <circle cx="22" cy="22" r="18" stroke="currentColor" strokeWidth="2.8" />
      </svg>

      {/* Medium hollow circle — lower left */}
      <svg
        viewBox="0 0 80 80"
        fill="none"
        className="absolute bottom-[9%] left-[9%] h-[44px] w-[44px] text-[#18181B] sm:bottom-[14%] sm:left-[18%] sm:h-[60px] sm:w-[60px] lg:bottom-[15%] lg:left-[23%] lg:h-[70px] lg:w-[70px]"
      >
        <circle cx="40" cy="40" r="35" stroke="currentColor" strokeWidth="4" />
      </svg>

      {/* Bold hand-drawn X marks */}
      {/* Upper-left X */}
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className="absolute left-[26%] top-[26%] hidden h-[26px] w-[26px] -rotate-12 text-[#18181B] lg:block xl:left-[28%] xl:top-[27%] xl:h-[29px] xl:w-[29px]"
      >
        <path
          d="M 8 8 L 28 28 M 28 8 L 8 28"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>

      {/* Small mid-left X */}
      <svg
        viewBox="0 0 28 28"
        fill="none"
        className="absolute left-[29%] top-[53%] hidden h-[18px] w-[18px] rotate-6 text-[#18181B] lg:block xl:left-[30.5%] xl:top-[54%] xl:h-[20px] xl:w-[20px]"
      >
        <path
          d="M 6 6 L 22 22 M 22 6 L 6 22"
          stroke="currentColor"
          strokeWidth="4.6"
          strokeLinecap="round"
        />
      </svg>

      {/* Lower-right bold X */}
      <svg
        viewBox="0 0 38 38"
        fill="none"
        className="absolute bottom-[10%] right-[12%] h-[22px] w-[22px] rotate-12 text-[#18181B] sm:bottom-[15%] sm:right-[16%] sm:h-[28px] sm:w-[28px] lg:bottom-[17%] lg:right-[23%] lg:h-[32px] lg:w-[32px]"
      >
        <path
          d="M 8 8 L 30 30 M 30 8 L 8 30"
          stroke="currentColor"
          strokeWidth="6.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
