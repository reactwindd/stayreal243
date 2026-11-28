"use client";

import { motion, type HTMLMotionProps } from "motion/react";
import { Check, Loader2 } from "lucide-react";
import { hapticSuccess, hapticTap, hapticWarning } from "@/lib/haptics";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "emerald"
  | "amber"
  | "danger"
  | "ghost";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-zinc-900 text-white hover:bg-zinc-800 active:bg-zinc-950 shadow-xs",
  secondary:
    "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 active:bg-zinc-100",
  emerald:
    "bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 shadow-sm",
  amber:
    "bg-amber-600 text-white hover:bg-amber-700 active:bg-amber-800 shadow-sm",
  danger:
    "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 active:bg-rose-200",
  ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
};

interface MotionButtonProps extends HTMLMotionProps<"button"> {
  variant?: ButtonVariant;
  loading?: boolean;
  success?: boolean;
  haptic?: "tap" | "success" | "warning" | "none";
  children: React.ReactNode;
}

export function MotionButton({
  variant = "primary",
  loading = false,
  success = false,
  haptic = "tap",
  className = "",
  disabled,
  onClick,
  children,
  ...rest
}: MotionButtonProps) {
  function handleClick(e: React.MouseEvent<HTMLButtonElement>) {
    if (!disabled && !loading) {
      if (haptic === "success") hapticSuccess();
      else if (haptic === "warning") hapticWarning();
      else if (haptic === "tap") hapticTap();
    }
    onClick?.(e);
  }

  return (
    <motion.button
      whileTap={disabled || loading ? undefined : { scale: 0.96 }}
      transition={{ type: "spring", stiffness: 520, damping: 28 }}
      disabled={disabled || loading}
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
      ) : success ? (
        <Check className="h-4 w-4 shrink-0" />
      ) : null}
      {children}
    </motion.button>
  );
}
