import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { useLanguage } from "@/contexts/LanguageContext";
import { localDateKey, recordDateKey } from "@/lib/dates";

interface Reminder {
  _id: string;
  medicineName: string;
  dosage: string;
  times: string[];
  instruction: string;
  isActive: boolean;
  completedDoses: { date: string; time: string }[];
}

type DoseState = "taken" | "missed" | "next" | "upcoming";

interface Dose {
  reminder: Reminder;
  time: string;
  state: DoseState;
  minutesAway: number;
}

const GRACE_MINUTES = 30;

const todayKey = () => localDateKey();

const minutesOfDay = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};

const isTaken = (r: Reminder, time: string) =>
  r.completedDoses?.some((d) => recordDateKey(d.date) === todayKey() && d.time === time);

export const formatInstruction = (instruction?: string) =>
  instruction && instruction !== "none" ? instruction.replace(/_/g, " ") : "";

/** Today's calendar leaf: the date, the Saka date, and every dose due today with its printed state. */
const DayLeaf = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [reminders, setReminders] = useState<Reminder[] | null>(null);
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    try {
      const res = await api.get<{ reminders: Reminder[] }>("/reminders");
      setReminders(res.status === "success" && res.data ? res.data.reminders : []);
    } catch {
      setReminders([]);
    }
  }, []);

  useEffect(() => {
    load();
    const tick = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(tick);
  }, [load]);

  const doses = useMemo<Dose[]>(() => {
    if (!reminders) return [];
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const list: Dose[] = [];
    reminders
      .filter((r) => r.isActive)
      .forEach((r) =>
        r.times.forEach((time) => {
          const away = minutesOfDay(time) - nowMin;
          const taken = isTaken(r, time);
          list.push({ reminder: r, time, minutesAway: away, state: taken ? "taken" : away < -GRACE_MINUTES ? "missed" : "upcoming" });
        }),
      );
    list.sort((a, b) => a.time.localeCompare(b.time));
    const next = list.find((d) => d.state === "upcoming");
    if (next) next.state = "next";
    return list;
  }, [reminders, now]);

  const markTaken = async (dose: Dose) => {
    try {
      const res = await api.post(`/reminders/${dose.reminder._id}/complete`, { date: todayKey(), time: dose.time });
      if (res.status === "success") {
        toast.success(t("reminders.markedTaken", { defaultValue: "Marked as taken" }));
        load();
      }
    } catch {
      toast.error(t("reminders.updateFailed", { defaultValue: "Failed to update status" }));
    }
  };

  const locale = `${language}-IN`;
  const monthYear = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(now);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(now);
  const sakaMonth = new Intl.DateTimeFormat(`${locale}-u-ca-indian`, { month: "long" }).format(now);
  const sakaMonthHi = new Intl.DateTimeFormat("hi-IN-u-ca-indian", { month: "long" }).format(now);
  const sakaFull = new Intl.DateTimeFormat(`${locale}-u-ca-indian`, { day: "numeric", month: "long", year: "numeric" }).format(now);
  const weekdayHi = new Intl.DateTimeFormat("hi-IN", { weekday: "long" }).format(now);

  const taken = doses.filter((d) => d.state === "taken").length;

  const relative = (mins: number) =>
    mins < 60
      ? t("home.inMinutes", { count: Math.max(mins, 0), defaultValue: "in {{count}} min" })
      : t("home.inHours", { count: Math.round(mins / 60), defaultValue: "in {{count}} h" });

  return (
    <section aria-labelledby="today-heading" className="leaf animate-leaf mx-4 px-5 pb-4 pt-3">
      <div className="label-caps flex items-baseline justify-between gap-3 text-primary">
        <span>{monthYear}</span>
        <span>{language === "en" ? `${sakaMonth} · ${sakaMonthHi}` : sakaMonth}</span>
      </div>

      <div className="mt-1 flex items-end gap-4">
        <span className="numeral text-[7.5rem] text-primary" aria-hidden="true">
          {now.getDate()}
        </span>
        <div className="min-w-0 pb-3">
          <h2 id="today-heading" className="text-[1.75rem] font-bold leading-none">
            {weekday}
          </h2>
          <p className="mt-1.5 text-[0.95rem] leading-snug text-muted-foreground">
            {language === "en" ? `${weekdayHi} · ` : ""}
            {sakaFull}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
        <h3 className="text-[1.05rem] font-bold">{t("home.todayDoses", { defaultValue: "Today's doses" })}</h3>
        {doses.length > 0 && (
          <span className="text-[0.95rem] font-semibold text-muted-foreground">
            {t("home.dosesTaken", { taken, total: doses.length, defaultValue: "{{taken}} of {{total}} taken" })}
          </span>
        )}
      </div>

      {reminders === null ? (
        <div className="space-y-3 py-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : doses.length === 0 ? (
        <div className="py-4">
          <p className="text-[1.05rem] text-muted-foreground">
            {t("home.noDosesToday", { defaultValue: "No doses planned for today." })}
          </p>
          <Link to="/reminders" className="tap mt-1 inline-flex items-center gap-1 font-semibold text-primary underline">
            {t("home.addReminder", { defaultValue: "Add a reminder" })}
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <ol className="mt-1">
          {doses.map((dose) => {
            const name = dose.reminder.medicineName;
            const detail = [dose.reminder.dosage, formatInstruction(dose.reminder.instruction)].filter(Boolean).join(" · ");
            return (
              <li
                key={`${dose.reminder._id}-${dose.time}`}
                className="grid grid-cols-[1.25rem_3.25rem_1fr_auto] items-center gap-x-3 border-b border-border/70 py-2.5 last:border-b-0"
              >
                <span className="flex h-7 items-center self-start pt-0.5" aria-hidden="true">
                  <span className={`mark-${dose.state}`} />
                </span>
                <span className="self-start pt-0.5 text-[1.125rem] font-bold leading-7 tabular-nums">{dose.time}</span>
                <span className="min-w-0">
                  <span
                    className={`block text-[1.0625rem] font-semibold leading-snug [overflow-wrap:anywhere] ${
                      dose.state === "missed" ? "text-muted-foreground line-through decoration-primary decoration-2" : ""
                    }`}
                  >
                    {name}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 text-[0.875rem] leading-snug text-muted-foreground">
                    {dose.state === "next" && (
                      <span className="rounded-full bg-secondary px-2 py-px text-[0.8125rem] font-bold text-secondary-foreground">
                        {relative(dose.minutesAway)}
                      </span>
                    )}
                    {dose.state === "missed" && <span className="font-bold text-primary">{t("dose.missed", { defaultValue: "Missed" })}</span>}
                    {detail && <span>{detail}</span>}
                  </span>
                </span>
                {dose.state === "taken" ? (
                  <span className="text-[0.875rem] font-bold text-accent">{t("dose.taken", { defaultValue: "Taken" })}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => markTaken(dose)}
                    aria-label={t("dose.markTakenFor", { name, time: dose.time, defaultValue: "Mark {{name}} at {{time}} as taken" })}
                    className="relative h-9 rounded-lg border-[1.5px] border-foreground/85 px-3 text-[0.9rem] font-bold transition-colors before:absolute before:-inset-1 before:content-[''] hover:bg-muted"
                  >
                    {t("dose.take", { defaultValue: "Take" })}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}

    </section>
  );
};

export default DayLeaf;
