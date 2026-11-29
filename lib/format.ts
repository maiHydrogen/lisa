const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Lakhs from 1,00,000 up, whole rupees below. */
export function money(value: number | null) {
  if (value === null) return "n/a";
  if (Math.abs(value) < 100_000) return `₹${rupees.format(value)}`;
  return `₹${(value / 100_000).toFixed(2).replace(/0$/, "")}L`;
}

export const percent = (value: number | null) => (value === null ? "n/a" : `${Math.round(value * 100)}%`);

export const times = (value: number | null) => (value === null ? "n/a" : `${value.toFixed(2)}x`);

export function shortDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

export const stageLabel = (stage: string) => {
  const text = stage.replace(/_/g, " ");
  return text[0].toUpperCase() + text.slice(1);
};
