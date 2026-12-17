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
        "flex w-full min-h-11 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-stone-400 transition-[border-color,box-shadow] duration-150 focus:border-teal-700 focus:outline-none focus:ring-3 focus:ring-teal-700/12 disabled:cursor-not-allowed disabled:bg-stone-50 disabled:text-stone-500 [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#18181b]",
        className
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";
