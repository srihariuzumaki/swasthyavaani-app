import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CalendarDays, Stethoscope, BellRing, UserRound, LifeBuoy } from "lucide-react";

const BottomNav = () => {
  const { t } = useTranslation();

  const navItems = [
    { icon: CalendarDays, label: t("navigation.home", { defaultValue: "Home" }), path: "/home" },
    { icon: Stethoscope, label: t("navigation.symptoms", { defaultValue: "Symptoms" }), path: "/symptoms" },
    { icon: BellRing, label: t("navigation.reminders", { defaultValue: "Reminders" }), path: "/reminders" },
    { icon: UserRound, label: t("navigation.profile", { defaultValue: "Profile" }), path: "/profile" },
    { icon: LifeBuoy, label: t("navigation.help", { defaultValue: "Help" }), path: "/help" },
  ];

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-1/2 z-50 w-full max-w-[440px] -translate-x-1/2 bg-shell pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex h-[4.5rem] items-stretch">
        {navItems.map(({ icon: Icon, label, path }) => (
          <li key={path} className="flex-1">
            <NavLink
              to={path}
              className={({ isActive }) =>
                `group relative flex h-full flex-col items-center justify-center gap-1 text-[0.75rem] font-semibold transition-colors ${
                  isActive ? "text-shell-active" : "text-shell-foreground hover:text-primary-foreground"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    aria-hidden="true"
                    className={`absolute top-0 h-[3px] w-10 rounded-b-full bg-shell-active transition-transform duration-300 ${
                      isActive ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                  <Icon className="h-[1.4rem] w-[1.4rem]" strokeWidth={isActive ? 2.4 : 1.9} aria-hidden="true" />
                  <span className="max-w-full truncate px-1">{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default BottomNav;
