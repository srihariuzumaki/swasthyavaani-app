import { cn } from "@/lib/utils";

interface AppLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizeMap = {
  sm: "w-8 h-8 text-[0.95rem] rounded-lg",
  md: "w-12 h-12 text-[1.4rem] rounded-xl",
  lg: "w-16 h-16 text-[1.85rem] rounded-2xl",
  xl: "w-24 h-24 text-[2.8rem] rounded-[1.6rem]",
};

/** The स्व monogram set on a calendar-red tile. */
export function AppLogo({ size = "md", className }: AppLogoProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center bg-primary font-bold leading-none text-primary-foreground",
        sizeMap[size],
        className,
      )}
      style={{ fontFamily: '"Anek Devanagari", sans-serif' }}
    >
      <span className="translate-y-[0.06em]">स्व</span>
    </span>
  );
}
