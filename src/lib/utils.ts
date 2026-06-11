import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const MADRID_TIME_ZONE = "Europe/Madrid"

export function formatMadridDate(
  datetime: Date | string | number,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
): string {
  return new Date(datetime).toLocaleDateString("en-GB", {
    timeZone: MADRID_TIME_ZONE,
    ...options,
  })
}

export function formatMadridTime(
  datetime: Date | string | number,
  options: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" },
): string {
  return new Date(datetime).toLocaleTimeString("en-GB", {
    timeZone: MADRID_TIME_ZONE,
    ...options,
  })
}

