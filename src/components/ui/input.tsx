import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex w-full min-h-10 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 transition-[border-color,box-shadow] duration-150 focus:border-[#09090B] focus:outline-none focus:ring-3 focus:ring-zinc-900/10 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#09090b] dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:ring-zinc-100/10 dark:disabled:bg-zinc-900 dark:disabled:text-zinc-500 dark:[&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#09090b] dark:[&:-webkit-autofill]:[-webkit-text-fill-color:#fafafa]",
        className
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";
