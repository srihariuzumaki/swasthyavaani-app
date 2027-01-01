/**
 * LocalNotifications that also work in a browser.
 *
 * On Android/iOS this is the Capacitor plugin, unchanged. Capacitor's own web
 * implementation can't repeat at a time of day, has no channels and no action
 * buttons, so the web build uses this version instead: it schedules while the
 * tab is open, shows a system notification when permitted, and always shows an
 * in-app card with the registered actions (Take now / Snooze / Skip).
 */
import { Capacitor } from "@capacitor/core";
import { LocalNotifications as NativeLocalNotifications } from "@capacitor/local-notifications";
import { toast } from "sonner";
import { Bell } from "lucide-react";

type Notification = {
  id: number;
  title: string;
  body: string;
  schedule?: { at?: Date; on?: { hour?: number; minute?: number }; repeats?: boolean };
  actionTypeId?: string;
  extra?: any;
  [key: string]: any;
};
type Action = { id: string; title: string; destructive?: boolean };
type Listener = (payload: any) => void;

const pending = new Map<number, { notification: Notification; timer: ReturnType<typeof setTimeout> }>();
const actionTypes = new Map<string, Action[]>();
// One listener per event: pages re-register on every mount.
const listeners = new Map<string, Listener>();

function nextFireTime(n: Notification): Date | null {
  const s = n.schedule;
  if (!s) return new Date();
  if (s.at) return new Date(s.at);
  if (s.on) {
    const next = new Date();
    next.setHours(s.on.hour ?? 0, s.on.minute ?? 0, 0, 0);
    if (next.getTime() <= Date.now()) next.setDate(next.getDate() + 1);
    return next;
  }
  return null;
}

function emit(event: string, payload: any) {
  listeners.get(event)?.(payload);
}

function perform(notification: Notification, actionId: string) {
  emit("localNotificationActionPerformed", { actionId, notification });
}

function present(notification: Notification) {
  emit("localNotificationReceived", notification);

  if (typeof window.Notification !== "undefined" && window.Notification.permission === "granted" && document.hidden) {
    const system = new window.Notification(notification.title, { body: notification.body, tag: String(notification.id) });
    system.onclick = () => {
      window.focus();
      system.close();
    };
  }

  const actions = notification.actionTypeId ? actionTypes.get(notification.actionTypeId) : undefined;
  if (!actions?.length) {
    toast.info(notification.title, { description: notification.body, duration: 15_000 });
    return;
  }

  toast.custom(
    (id) => (
      <div className="w-[356px] max-w-[calc(100vw-2rem)] rounded-xl border bg-background p-4 shadow-lg">
        <div className="flex gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Bell className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{notification.title}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{notification.body}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={() => {
                toast.dismiss(id);
                perform(notification, action.id);
              }}
              className={
                action.destructive
                  ? "rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted"
                  : action.id === actions[0].id
                    ? "rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    : "rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
              }
            >
              {action.title}
            </button>
          ))}
        </div>
      </div>
    ),
    { duration: 5 * 60_000 },
  );
}

function arm(notification: Notification) {
  const existing = pending.get(notification.id);
  if (existing) clearTimeout(existing.timer);

  const at = nextFireTime(notification);
  if (!at) return;
  // setTimeout overflows past ~24.8 days; anything scheduled here is within a day or two.
  const delay = Math.min(Math.max(at.getTime() - Date.now(), 0), 2 ** 31 - 1);
  const timer = setTimeout(() => {
    pending.delete(notification.id);
    present(notification);
    // `on` schedules repeat daily, like the native plugin.
    if (notification.schedule?.on || notification.schedule?.repeats) arm(notification);
  }, delay);
  pending.set(notification.id, { notification, timer });
}

const webLocalNotifications = {
  async requestPermissions() {
    // In-app cards always work; the browser prompt is only shown after a user action (see schedule).
    return { display: "granted" as const };
  },
  async checkPermissions() {
    return { display: "granted" as const };
  },
  async createChannel() {},
  async deleteChannel() {},
  async listChannels() {
    return { channels: [] };
  },
  async registerActionTypes({ types }: { types: { id: string; actions?: Action[] }[] }) {
    types.forEach((t) => actionTypes.set(t.id, t.actions || []));
  },
  async schedule({ notifications }: { notifications: Notification[] }) {
    const activation = (navigator as any).userActivation;
    if (typeof window.Notification !== "undefined" && window.Notification.permission === "default" && activation?.isActive) {
      window.Notification.requestPermission().catch(() => undefined);
    }
    notifications.forEach(arm);
    return { notifications: notifications.map((n) => ({ id: n.id })) };
  },
  async cancel({ notifications }: { notifications: { id: number }[] }) {
    notifications.forEach(({ id }) => {
      const entry = pending.get(id);
      if (entry) clearTimeout(entry.timer);
      pending.delete(id);
    });
  },
  async getPending() {
    return { notifications: [...pending.values()].map(({ notification }) => notification) };
  },
  async addListener(event: string, fn: Listener) {
    listeners.set(event, fn);
    return {
      remove: async () => {
        if (listeners.get(event) === fn) listeners.delete(event);
      },
    };
  },
  async removeAllListeners() {
    listeners.clear();
  },
};

export const LocalNotifications = (
  Capacitor.isNativePlatform() ? NativeLocalNotifications : webLocalNotifications
) as typeof NativeLocalNotifications;
