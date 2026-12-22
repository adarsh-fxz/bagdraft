import type { ComponentProps } from "react";

const VARIANTS = {
  primary:
    "bg-berry font-bold text-white shadow-button not-disabled:hover:-translate-y-px not-disabled:hover:brightness-112 not-disabled:active:translate-y-px disabled:bg-board-raised disabled:text-mute disabled:shadow-none",
  quiet: "bg-board font-semibold not-disabled:hover:bg-board-raised disabled:text-mute",
  raised: "bg-board-raised font-semibold not-disabled:hover:bg-line disabled:text-mute",
} as const;

const SIZES = {
  sm: "h-11 px-5 text-base",
  md: "h-13 px-6 text-lg",
  lg: "h-16 px-9 text-xl",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;
export type ButtonSize = keyof typeof SIZES;

/** Classes of a button, for links that should look like one. */
export const buttonStyle = (variant: ButtonVariant = "primary", size: ButtonSize = "md") =>
  `inline-flex shrink-0 items-center justify-center gap-2 rounded-xl whitespace-nowrap transition duration-150 ease-out ${VARIANTS[variant]} ${SIZES[size]}`;

interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({ variant, size, className = "", ...props }: ButtonProps) {
  return (
    <button type="button" className={`${buttonStyle(variant, size)} ${className}`} {...props} />
  );
}
