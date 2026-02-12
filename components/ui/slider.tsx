"use client";
import * as React from "react";
import { cn } from "./cn";

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  className
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <input
        className="w-40 accent-[rgb(var(--accent))]"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="text-xs text-muted tabular-nums w-10 text-right">{value}</span>
    </div>
  );
}
