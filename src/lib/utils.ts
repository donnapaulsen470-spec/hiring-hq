import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export const APP_TIME_ZONE = "Asia/Kolkata";

type DateInput = Date | string | number;

function toDateParts(input: DateInput, withTime: boolean) {
  const formatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(withTime
      ? {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }
      : {}),
  });

  const parts = formatter.formatToParts(input instanceof Date ? input : new Date(input));
  const map = new Map(parts.map((part) => [part.type, part.value]));

  return {
    year: map.get("year") ?? "0000",
    month: map.get("month") ?? "00",
    day: map.get("day") ?? "00",
    hour: map.get("hour") ?? "00",
    minute: map.get("minute") ?? "00",
  };
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function toIndianLakhLabel(value: number) {
  return `${(value / 100).toFixed(1).replace(/\.0$/, "")}L`;
}

export function daysSince(date: Date) {
  const now = Date.now();
  const then = new Date(date).getTime();
  return Math.max(0, Math.floor((now - then) / (1000 * 60 * 60 * 24)));
}

export function safeJsonParse<T>(input: string, fallback: T): T {
  try {
    return JSON.parse(input) as T;
  } catch {
    return fallback;
  }
}

export function formatDateIST(input: DateInput) {
  const { year, month, day } = toDateParts(input, false);
  return `${year}-${month}-${day}`;
}

export function formatDateTimeIST(input: DateInput, withZone = true) {
  const { year, month, day, hour, minute } = toDateParts(input, true);
  const value = `${year}-${month}-${day} ${hour}:${minute}`;
  return withZone ? `${value} IST` : value;
}
