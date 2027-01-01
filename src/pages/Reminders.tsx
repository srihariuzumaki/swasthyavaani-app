import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Check } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { formatInstruction } from "@/components/home/DayLeaf";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import api from "@/lib/api";
import { localDateKey, recordDateKey } from "@/lib/dates";
import AddReminderDialog from "@/components/reminders/AddReminderDialog";

interface Reminder {
  _id: string;
  medicineName: string;
  type: string;
  dosage: string;
  times: string[];
  frequency: string;
  instruction: string;
  isActive: boolean;
  notificationIds?: number[];
  completedDoses: { date: string; time: string }[];
  snoozedUntil?: string;  // ADD THIS
  snoozeCount?: number;    // ADD THIS
}

const Reminders = () => {
  const { t } = useTranslation();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);

  useEffect(() => {
    fetchReminders();
    requestNotificationPermissions();
    initNotificationListeners();
  }, []);

  const requestNotificationPermissions = async () => {
    const { notificationService } = await import('@/lib/notificationService');
    await notificationService.requestPermissions();
  };

  const initNotificationListeners = async () => {
    const { notificationService } = await import('@/lib/notificationService');
    await notificationService.initListeners();
  };

  const fetchReminders = async () => {
    try {
      setLoading(true);
      const response = await api.get<{ reminders: Reminder[] }>('/reminders');
      if (response.status === 'success' && response.data) {
        setReminders(response.data.reminders);

        // Reschedule all active reminders to ensure notifications are set
        const { notificationService } = await import('@/lib/notificationService');
        response.data.reminders.forEach(reminder => {
          if (reminder.isActive) {
            notificationService.scheduleReminder(reminder);
          }
        });
      }
    } catch (error) {
      console.error('Error fetching reminders:', error);
      toast.error(t("reminders.fetchFailed", { defaultValue: "Failed to load reminders" }));
    } finally {
      setLoading(false);
    }
  };

  const deleteReminder = async (id: string) => {
    try {
      const reminderToDelete = reminders.find(r => r._id === id);
      const response = await api.delete(`/reminders/${id}`);

      if (response.status === 'success') {
        setReminders(prev => prev.filter(r => r._id !== id));

        // Cancel local notifications
        if (reminderToDelete?.notificationIds) {
          const { notificationService } = await import('@/lib/notificationService');
          await notificationService.cancelReminder(reminderToDelete.notificationIds);
        }

        toast.success(t("reminders.reminderDeleted", { defaultValue: "Reminder deleted" }));
      }
    } catch (error) {
      console.error('Error deleting reminder:', error);
      toast.error(t("reminders.deleteFailed", { defaultValue: "Failed to delete reminder" }));
    }
  };

  const markAsTaken = async (reminder: Reminder, time: string) => {
    try {
      const today = localDateKey();
      const response = await api.post(`/reminders/${reminder._id}/complete`, {
        date: today,
        time: time
      });

      if (response.status === 'success') {
        toast.success(t("reminders.markedTaken", { defaultValue: "Marked as taken" }));
        fetchReminders(); // Refresh to update UI
      }
    } catch (error) {
      console.error('Error marking as taken:', error);
      toast.error(t("reminders.updateFailed", { defaultValue: "Failed to update status" }));
    }
  };



  const isTakenToday = (reminder: Reminder, time: string) => {
    const today = localDateKey();
    return reminder.completedDoses?.some(d =>
      recordDateKey(d.date) === today && d.time === time
    );
  };

  // Flatten reminders into individual dose instances for display
  const getTodayDoses = () => {
    const doses: { reminder: Reminder; time: string; taken: boolean }[] = [];

    reminders.forEach(reminder => {
      if (!reminder.isActive) return;

      reminder.times.forEach(time => {
        doses.push({
          reminder,
          time,
          taken: isTakenToday(reminder, time)
        });
      });
    });

    // Sort by time
    return doses.sort((a, b) => a.time.localeCompare(b.time));
  };

  const todayDoses = getTodayDoses();
  const activeDoses = todayDoses.filter(d => !d.taken);
  const completedDoses = todayDoses.filter(d => d.taken);

  const minutesNow = new Date().getHours() * 60 + new Date().getMinutes();
  const isMissed = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + (m || 0) < minutesNow - 30;
  };
  const isSnoozed = (r: Reminder) => !!r.snoozedUntil && new Date(r.snoozedUntil) > new Date();
  const activeReminders = reminders.filter((r) => r.isActive);

  return (
    <main className="pb-nav">
      <PageHeader
        title={t("reminders.title", { defaultValue: "Medication Reminders" })}
        subtitle={t("reminders.subtitle", { defaultValue: "Never miss your dose again" })}
      >
        <Button onClick={() => setShowAddDialog(true)} size="lg" className="mt-4 w-full">
          <Plus aria-hidden="true" />
          {t("reminders.addNewReminder", { defaultValue: "Add New Reminder" })}
        </Button>
      </PageHeader>

      {loading ? (
        <div className="space-y-3 px-5 py-6" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : (
        <>
          <section aria-labelledby="due-heading" className="px-5 pt-6">
            <div className="flex items-baseline justify-between">
              <h2 id="due-heading" className="text-[1.25rem] font-bold">
                {t("reminders.todaysReminders", { defaultValue: "Today's Reminders" })}
              </h2>
              {todayDoses.length > 0 && (
                <span className="text-[0.95rem] font-semibold text-muted-foreground">
                  {t("home.dosesTaken", { taken: completedDoses.length, total: todayDoses.length, defaultValue: "{{taken}} of {{total}} taken" })}
                </span>
              )}
            </div>

            {activeDoses.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-input px-4 py-6 text-center text-[1rem] text-muted-foreground">
                {todayDoses.length > 0
                  ? t("reminders.allDone", { defaultValue: "All of today's doses are taken." })
                  : t("reminders.noActiveReminders", { defaultValue: "No active reminders" })}
              </p>
            ) : (
              <ol className="mt-2">
                {activeDoses.map((dose, index) => {
                  const missed = isMissed(dose.time);
                  const isNext = !missed && activeDoses.findIndex((d) => !isMissed(d.time)) === index;
                  const detail = [dose.reminder.dosage, formatInstruction(dose.reminder.instruction)].filter(Boolean).join(" · ");
                  return (
                    <li
                      key={`${dose.reminder._id}-${dose.time}-${index}`}
                      className="grid grid-cols-[1.25rem_3.25rem_1fr_auto] items-center gap-x-3 border-b border-border py-3"
                    >
                      <span className="flex h-7 items-center self-start" aria-hidden="true">
                        <span className={missed ? "mark-missed" : isNext ? "mark-next" : "mark-upcoming"} />
                      </span>
                      <span className="self-start text-[1.125rem] font-bold leading-7 tabular-nums">{dose.time}</span>
                      <span className="min-w-0">
                        <span className={`block text-[1.0625rem] font-semibold leading-snug [overflow-wrap:anywhere] ${missed ? "line-through decoration-primary decoration-2" : ""}`}>
                          {dose.reminder.medicineName}
                        </span>
                        {detail && <span className="block truncate text-[0.875rem] text-muted-foreground">{detail}</span>}
                        {missed && <span className="block text-[0.875rem] font-bold text-primary">{t("dose.missed", { defaultValue: "Missed" })}</span>}
                        {isSnoozed(dose.reminder) && (
                          <span className="mt-0.5 block text-[0.875rem] font-semibold text-foreground">
                            {t("reminders.snoozedUntil", {
                              time: new Date(dose.reminder.snoozedUntil!).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                              defaultValue: "Snoozed until {{time}}",
                            })}
                          </span>
                        )}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markAsTaken(dose.reminder, dose.time)}
                        aria-label={t("dose.markTakenFor", { name: dose.reminder.medicineName, time: dose.time, defaultValue: "Mark {{name}} at {{time}} as taken" })}
                        className="h-11"
                      >
                        <Check aria-hidden="true" />
                        {t("dose.take", { defaultValue: "Take" })}
                      </Button>
                    </li>
                  );
                })}
              </ol>
            )}

            {completedDoses.length > 0 && (
              <>
                <h3 className="mt-6 text-[1rem] font-bold text-muted-foreground">
                  {t("reminders.completedToday", { defaultValue: "Completed Today" })}
                </h3>
                <ol className="mt-1">
                  {completedDoses.map((dose, index) => (
                    <li
                      key={`${dose.reminder._id}-${dose.time}-${index}`}
                      className="grid grid-cols-[1.25rem_3.25rem_1fr_auto] items-center gap-x-3 border-b border-border py-2.5 text-muted-foreground"
                    >
                      <span className="mark-taken" aria-hidden="true" />
                      <span className="text-[1.0625rem] font-bold tabular-nums">{dose.time}</span>
                      <span className="truncate text-[1.0625rem] font-semibold">{dose.reminder.medicineName}</span>
                      <span className="text-[0.875rem] font-bold text-accent">{t("dose.taken", { defaultValue: "Taken" })}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>

          {activeReminders.length > 0 && (
            <section aria-labelledby="manage-heading" className="px-5 pt-9">
              <h2 id="manage-heading" className="text-[1.25rem] font-bold">
                {t("reminders.allReminders", { defaultValue: "All reminders" })}
              </h2>
              <ul className="mt-3 space-y-2.5">
                {activeReminders.map((r) => (
                  <li key={r._id} className="sheet flex items-center gap-4 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[1.0625rem] font-bold">{r.medicineName}</p>
                      <p className="text-[0.9rem] text-muted-foreground">
                        {[r.dosage, r.frequency?.replace(/_/g, " ")].filter(Boolean).join(" · ")}
                      </p>
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        {r.times.map((time) => (
                          <span key={time} className="rounded-md bg-muted px-2 py-0.5 text-[0.875rem] font-bold tabular-nums">
                            {time}
                          </span>
                        ))}
                      </p>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="ml-2 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          aria-label={t("reminders.deleteFor", { name: r.medicineName, defaultValue: "Delete reminder for {{name}}" })}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>{t("reminders.deleteTitle", { name: r.medicineName, defaultValue: "Delete {{name}}?" })}</AlertDialogTitle>
                          <AlertDialogDescription>
                            {t("reminders.deleteBody", { defaultValue: "You will stop getting reminders for this medicine." })}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t("common.cancel", { defaultValue: "Cancel" })}</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteReminder(r._id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            {t("common.delete", { defaultValue: "Delete" })}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <AddReminderDialog open={showAddDialog} onOpenChange={setShowAddDialog} onSuccess={fetchReminders} />
    </main>
  );
};

export default Reminders;
