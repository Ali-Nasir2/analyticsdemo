"use client";
import * as React from "react";
import { cn } from "./cn";

export type Option<T extends string> = { value: T; label: string };

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className
}: {
  value: T;
  onChange: (v: T) => void;
  options: Option<T>[];
  className?: string;
}) {
  return (
    <div className={cn("inline-flex rounded-xl2 border border-border/70 bg-white/3 p-1", className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={cn(
              "px-3 py-1.5 text-xs rounded-lg transition",
              active ? "bg-white/7 text-fg border border-border/70" : "text-muted hover:text-fg"
            )}
            type="button"
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
