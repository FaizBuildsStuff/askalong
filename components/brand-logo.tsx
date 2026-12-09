import { cn } from "cn";

interface BrandMarkProps {
  className?: string;
  accentClassName?: string;
}

export function BrandMark({
  className,
  accentClassName = "text-[#2563eb] dark:text-[#3b82f6]",
}: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("size-6 shrink-0", className)}
    >
      <path
        d="M16 4.5L5.5 27.5H10.2L16 14.3L21.8 27.5H26.5L16 4.5Z"
        fill="currentColor"
      />
      <path
        d="M16 18.2L12.6 25.5H19.4L16 18.2Z"
        fill="currentColor"
        className={accentClassName}
      />
    </svg>
  );
}

interface BrandLogoProps {
  className?: string;
  markClassName?: string;
  accentClassName?: string;
  textClassName?: string;
}

export function BrandLogo({
  className,
  markClassName,
  accentClassName,
  textClassName,
}: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <BrandMark
        className={markClassName}
        accentClassName={accentClassName}
      />
      <span
        className={cn(
          "text-[20px] font-semibold leading-none tracking-[-0.055em]",
          textClassName
        )}
      >
        askalong
      </span>
    </span>
  );
}
