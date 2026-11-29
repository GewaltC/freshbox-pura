import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AppSettings, FoodItem } from '../types';
import { addDaysISO, diffDays, parseLocalISO, todayISO } from './date';

export interface DailyDigestEntry {
  id: number;
  dateISO: string;
  hour: number;
  minute: number;
  title: string;
  body: string;
  urgentCount: number;
}

const DAILY_CHANNEL_ID = 'freshbox-daily';
const BASE_NOTIFICATION_ID = 2000;

export function parseReminderTime(hhmm: string): { hour: number; minute: number } {
  const match = hhmm.match(/^(\d{1,2}):(\d{1,2})$/);
  if (!match) return { hour: 9, minute: 0 };
  const hour = Math.min(23, Math.max(0, Number.parseInt(match[1], 10)));
  const minute = Math.min(59, Math.max(0, Number.parseInt(match[2], 10)));
  return { hour, minute };
}

export function buildDailyDigestPlan(
  items: FoodItem[],
  alertDays: number,
  reminderTime: string,
  baseISO: string = todayISO(),
  daysAhead = 7,
): DailyDigestEntry[] {
  const active = items.filter((item) => item.status === 'active');
  if (active.length === 0) return [];

  const { hour, minute } = parseReminderTime(reminderTime);
  const plan: DailyDigestEntry[] = [];

  for (let offset = 0; offset < daysAhead; offset += 1) {
    const checkDate = addDaysISO(baseISO, offset);
    const expiring = active
      .filter((item) => {
        const d = diffDays(item.expiryDate, checkDate);
        return d <= alertDays;
      })
      .sort((a, b) => diffDays(a.expiryDate, checkDate) - diffDays(b.expiryDate, checkDate));

    if (expiring.length === 0) continue;

    const previewNames = expiring
      .slice(0, 3)
      .map((item) => {
        const d = diffDays(item.expiryDate, checkDate);
        const tag = d < 0 ? '已过期' : d === 0 ? '今天到期' : d === 1 ? '明天到期' : `剩${d}天`;
        return `${item.name}(${tag})`;
      })
      .join('、');

    const extra = expiring.length > 3 ? ` 等共 ${expiring.length} 件` : '';
    plan.push({
      id: BASE_NOTIFICATION_ID + offset,
      dateISO: checkDate,
      hour,
      minute,
      title: `鲜匣提醒：今日有 ${expiring.length} 件食材需优先处理`,
      body: `${previewNames}${extra}，点击查看搭配食谱`,
      urgentCount: expiring.length,
    });
  }

  return plan;
}

export async function syncDailyNotifications(
  items: FoodItem[],
  settings: AppSettings,
): Promise<{ scheduled: number; native: boolean }> {
  if (!Capacitor.isNativePlatform()) {
    return { scheduled: 0, native: false };
  }

  try {
    const cancelIds = Array.from({ length: 10 }, (_, idx) => ({
      id: BASE_NOTIFICATION_ID + idx,
    }));
    await LocalNotifications.cancel({ notifications: cancelIds }).catch(() => {});

    if (!settings.dailyReminderEnabled) {
      return { scheduled: 0, native: true };
    }

    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== 'granted') {
      return { scheduled: 0, native: true };
    }

    await LocalNotifications.createChannel({
      id: DAILY_CHANNEL_ID,
      name: '鲜匣每日保质期汇总',
      description: '每日定时汇总冰箱临期与过期食材，避免频繁打扰',
      importance: 4,
      visibility: 1,
    }).catch(() => {});

    const now = new Date();
    const plan = buildDailyDigestPlan(
      items,
      settings.alertDays,
      settings.dailyReminderTime,
    );

    const notifications = plan
      .map((entry) => {
        const target = parseLocalISO(entry.dateISO);
        target.setHours(entry.hour, entry.minute, 0, 0);
        if (target.getTime() <= now.getTime() + 10_000) return null;
        return {
          id: entry.id,
          title: entry.title,
          body: entry.body,
          channelId: DAILY_CHANNEL_ID,
          schedule: { at: target, allowWhileIdle: true },
        };
      })
      .filter((n): n is NonNullable<typeof n> => n !== null);

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
    return { scheduled: notifications.length, native: true };
  } catch {
    return { scheduled: 0, native: true };
  }
}

export async function sendTestNotification(
  items: FoodItem[],
  alertDays: number,
): Promise<{ ok: boolean; message: string }> {
  const active = items.filter((i) => i.status === 'active');
  const today = todayISO();
  const urgent = active.filter((i) => diffDays(i.expiryDate, today) <= alertDays);
  const title =
    urgent.length > 0
      ? `鲜匣提醒：当前有 ${urgent.length} 件食材临期或过期`
      : '鲜匣 FreshBox 通知测试成功';
  const body =
    urgent.length > 0
      ? urgent
          .slice(0, 3)
          .map((i) => i.name)
          .join('、') + ' 建议优先食用'
      : '目前冰箱食材全部处于新鲜期！';

  if (Capacitor.isNativePlatform()) {
    try {
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        perm = await LocalNotifications.requestPermissions();
      }
      if (perm.display !== 'granted') {
        return { ok: false, message: '请在系统设置中允许鲜匣发送通知' };
      }
      await LocalNotifications.createChannel({
        id: DAILY_CHANNEL_ID,
        name: '鲜匣每日保质期汇总',
        importance: 4,
      }).catch(() => {});
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 2999,
            title,
            body,
            channelId: DAILY_CHANNEL_ID,
            schedule: { at: new Date(Date.now() + 1500) },
          },
        ],
      });
      return { ok: true, message: '已发送系统测试通知（约 2 秒后弹出）' };
    } catch {
      return { ok: false, message: '发送原生通知失败，请检查通知权限' };
    }
  }

  if (typeof Notification === 'undefined') {
    return { ok: false, message: '当前浏览器不支持系统通知，请使用 APK 或华为日历 .ics' };
  }

  try {
    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    if (perm !== 'granted') {
      return { ok: false, message: '通知权限未授予，推荐使用华为日历 .ics 或 APK' };
    }
    new Notification(title, { body, icon: '/icon.svg' });
    return { ok: true, message: '已发送测试通知' };
  } catch {
    return { ok: false, message: '浏览器弹窗受限，建议导出 .ics 到华为日历' };
  }
}
