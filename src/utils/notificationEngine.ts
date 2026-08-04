import { LocalNotifications } from "@capacitor/local-notifications";
import { Capacitor } from "@capacitor/core";
import { NotificationPrefs, loadNotificationPrefs, DEFAULT_NOTIFICATION_PREFS } from "./storageSync";

export const MEAL_NOTIFICATION_IDS = {
  breakfast: 101,
  lunch: 102,
  dinner: 103,
} as const;

export type MealType = keyof typeof MEAL_NOTIFICATION_IDS;

export const MEAL_DETAILS: Record<MealType, { id: number; title: string; body: string }> = {
  breakfast: {
    id: MEAL_NOTIFICATION_IDS.breakfast,
    title: "Breakfast Reminder",
    body: "Good morning! Time to log your breakfast and fuel your day.",
  },
  lunch: {
    id: MEAL_NOTIFICATION_IDS.lunch,
    title: "Lunch Reminder",
    body: "Time for lunch! Log your meal to stay on track with your macros.",
  },
  dinner: {
    id: MEAL_NOTIFICATION_IDS.dinner,
    title: "Dinner Reminder",
    body: "Don't forget to log your dinner and check today's adherence.",
  },
};

/**
 * Contextual permission requester. Must ONLY be invoked when the user interacts
 * with a notification toggle or setting, NEVER on cold app launch.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === "granted") {
      return true;
    }
    const res = await LocalNotifications.requestPermissions();
    return res.display === "granted";
  } catch (e) {
    console.warn("[NotificationEngine] Failed to request permissions:", e);
    return false;
  }
}

/**
 * Cancels a single meal reminder by its stable notification ID.
 */
export async function cancelMealReminder(id: number): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
  } catch (e) {
    console.warn(`[NotificationEngine] Failed to cancel notification ${id}:`, e);
  }
}

/**
 * Schedules a daily repeating meal reminder. Always cancels any previous schedule for
 * this ID first to prevent duplicate pending notifications.
 */
export async function scheduleMealReminder(
  id: number,
  hour: number,
  minute: number,
  title: string,
  body: string
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await cancelMealReminder(id);

    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title,
          body,
          schedule: {
            on: {
              hour,
              minute,
            },
            repeats: true,
            allowWhileIdle: true,
          },
        },
      ],
    });
  } catch (e) {
    console.warn(`[NotificationEngine] Failed to schedule notification ${id}:`, e);
  }
}

/**
 * Synchronizes scheduled OS local notifications with current NotificationPrefs.
 */
export async function syncMealReminders(prefs: NotificationPrefs): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const meals: MealType[] = ["breakfast", "lunch", "dinner"];
  for (const meal of meals) {
    const setting = prefs[meal];
    const detail = MEAL_DETAILS[meal];
    if (setting.enabled) {
      await scheduleMealReminder(detail.id, setting.hour, setting.minute, detail.title, detail.body);
    } else {
      await cancelMealReminder(detail.id);
    }
  }
}

/**
 * Cold-boot initializer. Re-registers schedules for enabled reminders ONLY IF
 * POST_NOTIFICATIONS permission has already been granted. Never requests permissions.
 */
export async function initAppBootReminders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display === "granted") {
      const prefs = loadNotificationPrefs() ?? DEFAULT_NOTIFICATION_PREFS;
      await syncMealReminders(prefs);
    }
  } catch (e) {
    console.warn("[NotificationEngine] Boot reminder sync skipped/failed:", e);
  }
}
