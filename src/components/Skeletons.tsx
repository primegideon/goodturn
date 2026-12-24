"use client";

function ShimmerBlock({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-skeleton rounded-xl bg-[#EAE5DC] dark:bg-[#241F1C] ${className}`}
    />
  );
}

export function FeedSkeleton() {
  return (
    <div role="status" aria-label="Loading campus feed" className="space-y-8">
      <div className="space-y-3">
        <div className="flex items-center gap-3 px-1">
          <ShimmerBlock className="h-3.5 w-16 rounded-full" />
          <div className="h-px flex-1 bg-[#E6E2D9] dark:bg-[#2A2420]" />
        </div>
        <div className="overflow-hidden rounded-[26px] border border-[#E6E2D9] bg-white divide-y divide-[#F0ECE4] dark:border-[#2A2420] dark:bg-[#171412] dark:divide-[#241F1C]">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <ShimmerBlock className="h-11 w-11 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <ShimmerBlock className="h-4 w-3/4 max-w-[340px]" />
                  <ShimmerBlock className="h-3 w-1/2 max-w-[210px]" />
                </div>
              </div>
              <ShimmerBlock className="h-4 w-14 shrink-0 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Loading campus feed…</span>
    </div>
  );
}

export function CreateTableSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading your requests"
      className="w-full overflow-hidden rounded-[26px] border border-[#E6E2D9] bg-white dark:border-[#2A2420] dark:bg-[#171412]"
    >
      <div className="grid grid-cols-[54%_22%_24%] border-b border-[#EFECE4] px-5 py-3.5 dark:border-[#2A2420]">
        <ShimmerBlock className="h-3 w-16 rounded-full" />
        <ShimmerBlock className="h-3 w-12 rounded-full" />
        <ShimmerBlock className="h-3 w-20 rounded-full" />
      </div>
      <div className="divide-y divide-[#F0ECE4] dark:divide-[#241F1C]">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="grid grid-cols-[54%_22%_24%] items-center px-5 py-4"
          >
            <div className="flex items-center gap-3.5 pr-4">
              <ShimmerBlock className="h-10 w-10 shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <ShimmerBlock className="h-4 w-4/5" />
                <ShimmerBlock className="h-3 w-1/2" />
              </div>
            </div>
            <ShimmerBlock className="h-4 w-16 rounded-full" />
            <ShimmerBlock className="h-4 w-20 rounded-full" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading your requests…</span>
    </div>
  );
}

export function ChatSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading chats"
      className="flex flex-1 flex-col gap-4 py-4"
    >
      <div className="flex justify-center">
        <ShimmerBlock className="h-9 w-56 rounded-full" />
      </div>
      <div className="flex-1 space-y-3 px-1">
        <div className="flex justify-start">
          <ShimmerBlock className="h-12 w-56 rounded-[22px] rounded-bl-md" />
        </div>
        <div className="flex justify-end">
          <ShimmerBlock className="h-11 w-48 rounded-[22px] rounded-br-md" />
        </div>
        <div className="flex justify-start">
          <ShimmerBlock className="h-16 w-64 rounded-[22px] rounded-bl-md" />
        </div>
        <div className="flex justify-end">
          <ShimmerBlock className="h-11 w-40 rounded-[22px] rounded-br-md" />
        </div>
      </div>
      <span className="sr-only">Loading chats…</span>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div role="status" aria-label="Loading profile" className="space-y-8">
      <div className="flex flex-col gap-6 rounded-[28px] border border-[#E6E2D9] bg-white p-6 sm:flex-row sm:items-start sm:p-8 dark:border-[#2A2420] dark:bg-[#171412]">
        <ShimmerBlock className="h-[88px] w-[88px] shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <ShimmerBlock className="h-7 w-48" />
            <ShimmerBlock className="h-9 w-28 rounded-full" />
          </div>
          <ShimmerBlock className="h-4 w-56" />
          <div className="flex gap-6 pt-2">
            <ShimmerBlock className="h-4 w-20" />
            <ShimmerBlock className="h-4 w-20" />
            <ShimmerBlock className="h-4 w-24" />
          </div>
          <ShimmerBlock className="h-4 w-3/4 max-w-[400px]" />
        </div>
      </div>

      <div className="overflow-hidden rounded-[26px] border border-[#E6E2D9] bg-white divide-y divide-[#EFECE4] dark:border-[#2A2420] dark:bg-[#171412] dark:divide-[#24201C]">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-4 px-5 py-4"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <ShimmerBlock className="h-4 w-3/5" />
              <ShimmerBlock className="h-3 w-2/5" />
            </div>
            <ShimmerBlock className="h-4 w-16 rounded-full" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading profile…</span>
    </div>
  );
}
