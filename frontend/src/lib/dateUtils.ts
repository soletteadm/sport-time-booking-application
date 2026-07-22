/**
 * Get the start of the week (Monday at 00:00:00.000) for a given date.
 * This ensures all time slots for Monday (and the rest of the week) are included
 * when filtering time slots by week range.
 * 
 * @param date - The date to get the week start for
 * @returns A new Date object set to Monday at 00:00:00.000 of the week containing the input date
 */
export function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  // Reset time to midnight (00:00:00.000)
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Get the week number for a given date according to ISO 8601.
 * 
 * @param date - The date to get the week number for
 * @returns The ISO week number (1-53)
 */
export function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

/**
 * Format a time from a Date object to HH:MM format (24-hour).
 * 
 * @param date - The date to format
 * @returns Time string in HH:MM format
 */
export function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit',
    hour12: false 
  });
}

/**
 * Format a time from a BigInt timestamp (nanoseconds) to HH:MM format (24-hour).
 * 
 * @param timestamp - The timestamp in nanoseconds
 * @returns Time string in HH:MM format
 */
export function formatTimeFromBigInt(timestamp: bigint): string {
  const date = new Date(Number(timestamp) / 1000000);
  return date.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit',
    hour12: false 
  });
}

/**
 * Format a date from a BigInt timestamp (nanoseconds) to a readable string.
 * 
 * @param timestamp - The timestamp in nanoseconds
 * @returns Formatted date string
 */
export function formatDate(timestamp: bigint): string {
  const date = new Date(Number(timestamp) / 1000000);
  return date.toLocaleDateString('en-US', { 
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

/**
 * Parse a time string (HH:MM) and return the hour component.
 * 
 * @param timeStr - Time string in HH:MM format
 * @returns The hour component as a number
 */
export function parseTimeString(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours;
}

/**
 * Generate an array of hours between earliest and latest booking times.
 * 
 * @param earliestTime - Earliest booking time in HH:MM format
 * @param latestTime - Latest booking time in HH:MM format
 * @returns Array of hour numbers
 */
export function generateTimeSlotHours(earliestTime: string, latestTime: string): number[] {
  const startHour = parseTimeString(earliestTime);
  const endHour = parseTimeString(latestTime);
  
  const hours: number[] = [];
  for (let hour = startHour; hour < endHour; hour++) {
    hours.push(hour);
  }
  return hours;
}
