import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Shows a back button that returns to the previous screen. */
  back?: boolean;
  action?: ReactNode;
  children?: ReactNode;
}

/** Top of every inner screen: a red calendar edge, a heavy condensed title, an optional action. */
const PageHeader = ({ title, subtitle, back, action, children }: PageHeaderProps) => {
  const navigate = useNavigate();

  return (
    <header className="border-t-[6px] border-primary bg-card px-5 pb-5 pt-4 shadow-[0_1px_0_hsl(var(--border))]">
      {(back || action) && (
      <div className="mb-1 flex min-h-11 items-center justify-between gap-3">
        {back ? (
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="tap -ml-3 inline-flex items-center gap-1.5 rounded-full px-3 font-semibold text-foreground hover:bg-muted"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>Back</span>
          </button>
        ) : (
          <span />
        )}
        {action}
      </div>
      )}
      <h1 className="condensed mt-2 text-[2.125rem] font-extrabold leading-[1] tracking-[-0.015em]">{title}</h1>
      {subtitle && <p className="mt-2 text-[1.0625rem] leading-snug text-muted-foreground">{subtitle}</p>}
      {children}
    </header>
  );
};

export default PageHeader;
