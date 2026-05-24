import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(
  amount: number,
  currency: "USD" | "CNY" = "USD",
): string {
  const formatter = new Intl.NumberFormat(
    currency === "CNY" ? "zh-CN" : "en-US",
    {
      style: "currency",
      currency,
      maximumFractionDigits: amount < 0.01 ? 6 : 4,
    },
  );
  return formatter.format(amount);
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function truncate(str: string, n = 80): string {
  if (str.length <= n) return str;
  return `${str.slice(0, n - 1)}…`;
}
