import { cn } from "@/lib/utils";
import { AppLogo } from "./AppLogo";

interface LogoLoaderProps {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  showText?: boolean;
  text?: string;
}

/** Monogram over a short red rule that sweeps while work is in progress. */
export function LogoLoader({ size = "md", className, showText = false, text = "Loading..." }: LogoLoaderProps) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center justify-center gap-3", className)}>
      <AppLogo size={size} />
      <span className="relative block h-1 w-14 overflow-hidden rounded-full bg-muted">
        <span className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-primary motion-safe:animate-[loader-sweep_1.1s_cubic-bezier(0.65,0,0.35,1)_infinite_alternate]" />
      </span>
      {showText ? <p className="text-sm font-medium text-muted-foreground">{text}</p> : <span className="sr-only">{text}</span>}
      <style>{`@keyframes loader-sweep{from{transform:translateX(0)}to{transform:translateX(100%)}}`}</style>
    </div>
  );
}
