import type { Locale } from "./copy";

export function formatSize(bytes: number, locale: Locale) {
  if (bytes < 1_000_000)
    return new Intl.NumberFormat(locale, {
      style: "unit",
      unit: "kilobyte",
      maximumFractionDigits: 1,
    }).format(bytes / 1000);
  const display =
    bytes >= 1_000_000_000 ? bytes / 1_000_000_000 : bytes / 1_000_000;
  return (
    new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
      display,
    ) + (bytes >= 1_000_000_000 ? " GB" : " MB")
  );
}
