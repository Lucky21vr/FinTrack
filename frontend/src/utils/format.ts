import axios from "axios";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const inrCompactFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatCurrency(paise: number): string {
  return inrFormatter.format((paise || 0) / 100);
}

export function formatCompactCurrency(rupees: number): string {
  return inrCompactFormatter.format(rupees || 0);
}

export function formatDate(isoDate: string): string {
  if (!isoDate) return "";
  return new Date(`${isoDate.slice(0, 10)}T00:00:00`).toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );
}

/** Returns today's date in YYYY-MM-DD using the user's LOCAL timezone (not UTC). */
export function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getMonthName(month: number, year = 2000): string {
  return new Date(year, month - 1, 1).toLocaleString("en-IN", {
    month: "long",
  });
}

export function getShortMonthName(month: number, year = 2000): string {
  return new Date(year, month - 1, 1).toLocaleString("en-IN", {
    month: "short",
  });
}

export function getInitials(name?: string | null): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item: { msg?: string }) => item?.msg)
        .filter(Boolean);
      if (messages.length > 0) return messages.join(", ");
    }
    if (!err.response) {
      return "Unable to reach the server. Please check that the backend is running.";
    }
  }
  return fallback;
}
