const digits = new Intl.NumberFormat("bn-BD");
const dates = new Intl.DateTimeFormat("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const bn = (value: number) => digits.format(value);
/** "YYYY-MM-DD" → "১৬ ডিসেম্বর, ২০২৬" */
export const bnDate = (day: string) => dates.format(new Date(`${day}T00:00:00Z`));
export const bnCoordinates = (lat: number, lng: number) => {
  const format = (value: number) => new Intl.NumberFormat("bn-BD", { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(value);
  return `${format(lat)}° উ, ${format(lng)}° পূ`;
};
