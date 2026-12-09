export type BillingInterval = "monthly" | "yearly" | "one_time";

/**
 * Formats an integer cent amount into a USD currency string (e.g., 4900 -> "$49.00").
 */
export function formatCents(cents: number, currency = "USD"): string {
  const amount = (Number.isFinite(cents) ? cents : 0) / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats an ISO date string or Date into a concise readable date.
 */
export function formatDate(value?: string | Date | null): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

/**
 * Advances a date by one billing cycle (1 month or 1 year).
 */
export function addBillingCycle(
  fromDate: Date,
  interval: BillingInterval
): Date {
  const next = new Date(fromDate);
  if (interval === "monthly") {
    next.setMonth(next.getMonth() + 1);
  } else if (interval === "yearly") {
    next.setFullYear(next.getFullYear() + 1);
  }
  return next;
}

/**
 * Normalizes a plan price in cents to its monthly recurring revenue (MRR) contribution.
 */
export function toMonthlyCents(
  priceCents: number,
  interval: BillingInterval
): number {
  if (interval === "monthly") return priceCents;
  if (interval === "yearly") return Math.round(priceCents / 12);
  return 0;
}

/**
 * Human-readable interval label.
 */
export function formatInterval(interval: BillingInterval): string {
  switch (interval) {
    case "monthly":
      return "Monthly";
    case "yearly":
      return "Yearly";
    case "one_time":
      return "One-time";
  }
}
