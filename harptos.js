// Calendar of Harptos — pure date maths, no Owlbear Rodeo dependency.
//
// Time is stored as one integer: minutes elapsed since 00:00 on 1 Hammer, 0 DR.
// A year is always 365 days: 12 months of 30 days plus 5 festival days that
// sit between months and belong to no month or tenday. (Shieldmeet, the
// leap day every fourth year, is intentionally left out.)

export const MIN_PER_HOUR = 60;
export const MIN_PER_DAY = 24 * 60;
export const DAYS_PER_YEAR = 365;
export const MIN_PER_YEAR = DAYS_PER_YEAR * MIN_PER_DAY;

export const MONTHS = [
  { name: "Hammer", common: "Deepwinter" },
  { name: "Alturiak", common: "The Claw of Winter" },
  { name: "Ches", common: "The Claw of the Sunsets" },
  { name: "Tarsakh", common: "The Claw of the Storms" },
  { name: "Mirtul", common: "The Melting" },
  { name: "Kythorn", common: "The Time of Flowers" },
  { name: "Flamerule", common: "Summertide" },
  { name: "Eleasis", common: "Highsun" },
  { name: "Eleint", common: "The Fading" },
  { name: "Marpenoth", common: "Leaffall" },
  { name: "Uktar", common: "The Rotting" },
  { name: "Nightal", common: "The Drawing Down" },
];

// Festival days, keyed by the index of the month they follow.
export const FESTIVALS = {
  0: "Midwinter", // after Hammer
  3: "Greengrass", // after Tarsakh
  6: "Midsummer", // after Flamerule
  8: "Highharvestide", // after Eleint
  10: "Feast of the Moon", // after Uktar
};

// Harptos has no weekday names; days of a tenday are simply counted.
export const TENDAY_DAYS = [
  "First-day", "Second-day", "Third-day", "Fourth-day", "Fifth-day",
  "Sixth-day", "Seventh-day", "Eighth-day", "Ninth-day", "Tenth-day",
];
export const TENDAY_NAMES = ["first", "second", "third"];

// The ten slices of the day players see. `from` is the starting hour (0-23);
// each slice runs until the next one starts. Midnight wraps past 00:00.
// Edit the hours here to taste.
export const SLICES = [
  { name: "Dawn", from: 5 },
  { name: "Morning", from: 7 },
  { name: "Highsun", from: 11 },
  { name: "Afternoon", from: 13 },
  { name: "Dusk", from: 17 },
  { name: "Sunset", from: 19 },
  { name: "Evening", from: 20 },
  { name: "Midnight", from: 23 },
  { name: "Moondark", from: 1 },
  { name: "Night's End", from: 3 },
];

// Flat table of the 365 days of the year, built once.
// Each entry: { month, day } for a month day, or { festival, after } for a festival.
export const YEAR_DAYS = [];
MONTHS.forEach((_, m) => {
  for (let d = 1; d <= 30; d++) YEAR_DAYS.push({ month: m, day: d });
  if (FESTIVALS[m]) YEAR_DAYS.push({ festival: FESTIVALS[m], after: m });
});

const floorDiv = (a, b) => Math.floor(a / b);
const mod = (a, b) => ((a % b) + b) % b;

export function sliceForHour(hour) {
  // Latest slice whose start is <= hour; hours before the earliest start
  // (i.e. 00:00) belong to the slice that wraps over midnight.
  let best = null;
  for (const s of SLICES) {
    if (s.from <= hour && (!best || s.from > best.from)) best = s;
  }
  if (!best) best = SLICES.reduce((a, b) => (b.from > a.from ? b : a));
  return best.name;
}

/** Break total minutes into every calendar field. */
export function decompose(totalMinutes) {
  const year = floorDiv(totalMinutes, MIN_PER_YEAR);
  const minOfYear = mod(totalMinutes, MIN_PER_YEAR);
  const dayOfYear = floorDiv(minOfYear, MIN_PER_DAY); // 0-364
  const minOfDay = minOfYear % MIN_PER_DAY;
  const hour = floorDiv(minOfDay, MIN_PER_HOUR);
  const minute = minOfDay % MIN_PER_HOUR;
  const entry = YEAR_DAYS[dayOfYear];
  const out = { year, dayOfYear, hour, minute, slice: sliceForHour(hour) };
  if (entry.festival) {
    out.festival = entry.festival;
    out.after = entry.after;
  } else {
    out.month = entry.month;
    out.day = entry.day;
    out.tenday = floorDiv(entry.day - 1, 10); // 0-2
    out.dayOfTenday = (entry.day - 1) % 10; // 0-9
  }
  return out;
}

/** Build total minutes from year, day of year (0-364), hour and minute. */
export function compose(year, dayOfYear, hour = 0, minute = 0) {
  return year * MIN_PER_YEAR + dayOfYear * MIN_PER_DAY + hour * MIN_PER_HOUR + minute;
}

export function dayOfYearFor(month, day) {
  return YEAR_DAYS.findIndex((e) => e.month === month && e.day === day);
}

/**
 * Move by whole calendar months, keeping the day number and time of day.
 * A festival day counts as the 30th of the month it follows.
 */
export function addMonths(totalMinutes, n) {
  const t = decompose(totalMinutes);
  const month = t.festival ? t.after : t.month;
  const day = t.festival ? 30 : t.day;
  const index = t.year * 12 + month + n;
  return compose(floorDiv(index, 12), dayOfYearFor(mod(index, 12), day), t.hour, t.minute);
}

const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const pad = (n) => String(n).padStart(2, "0");

/** "14th of Mirtul, 1492 DR" or "Midsummer, 1492 DR" */
export function formatDate(t) {
  const what = t.festival ? t.festival : `${ordinal(t.day)} of ${MONTHS[t.month].name}`;
  return `${what}, ${t.year} DR`;
}

/** "Fourth-day of the second tenday · The Melting" or festival note */
export function formatDetail(t) {
  if (t.festival) {
    return `Festival day between ${MONTHS[t.after].name} and ${MONTHS[t.after + 1].name}`;
  }
  return `${TENDAY_DAYS[t.dayOfTenday]} of the ${TENDAY_NAMES[t.tenday]} tenday · ${MONTHS[t.month].common}`;
}

export function formatClock(t) {
  return `${pad(t.hour)}:${pad(t.minute)}`;
}

/** Label for a YEAR_DAYS entry, used in the GM's "set date" dropdown. */
export function dayLabel(entry) {
  return entry.festival ? `— ${entry.festival} —` : `${entry.day} ${MONTHS[entry.month].name}`;
}
