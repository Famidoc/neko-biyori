import type { TimeOfDay, TimeOverride } from '../data/types';

export function getTimeOfDayFromDate(date: Date = new Date()): TimeOfDay {
  const hour = date.getHours();
  const minute = date.getMinutes();
  const totalMinutes = hour * 60 + minute;

  if (totalMinutes >= 360 && totalMinutes < 660) {
    // 06:00 - 10:59
    return 'morning';
  }
  if (totalMinutes >= 660 && totalMinutes < 1020) {
    // 11:00 - 16:59
    return 'afternoon';
  }
  if (totalMinutes >= 1020 && totalMinutes < 1170) {
    // 17:00 - 19:29
    return 'evening';
  }
  // 19:30 - 05:59
  return 'night';
}

export function resolveTimeOfDay(override: TimeOverride, date: Date = new Date()): TimeOfDay {
  if (override === 'auto') {
    return getTimeOfDayFromDate(date);
  }
  return override;
}

export const TIME_LABELS: Record<TimeOfDay, { label: string; emoji: string; greeting: string }> = {
  morning: { label: '清晨', emoji: '🌅', greeting: '早安，微風吹進了溫柔的晨光' },
  afternoon: { label: '午後', emoji: '☀️', greeting: '午後陽光暖洋洋的，最適合一起打盹' },
  evening: { label: '黃昏', emoji: '🌇', greeting: '夕陽染紅了窗景，忙碌的一天辛苦了' },
  night: { label: '深夜', emoji: '🌙', greeting: '夜深了，小燈泡和貓咪靜靜陪伴著你' },
};
