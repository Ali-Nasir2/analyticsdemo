"use client";
import * as React from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "./cn";

type Props = HTMLMotionProps<"button"> & {
  variant?: "primary" | "ghost" | "danger";
  size?: "sm" | "md";
};

export function Button({ className, variant = "primary", size = "md", ...props }: Props) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl2 px-4 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-accent/40 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants: Record<string, string> = {
    primary: "bg-accent/12 text-fg border border-accent/25 hover:bg-accent/18 hover:border-accent/40",
    ghost: "bg-white/0 text-fg border border-border/70 hover:bg-white/5 hover:border-border",
    danger: "bg-danger/12 text-fg border border-danger/25 hover:bg-danger/18 hover:border-danger/40",
  };
  const sizes: Record<string, string> = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2 text-sm" };

  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      whileHover={{ y: -1 }}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    />
  );
}