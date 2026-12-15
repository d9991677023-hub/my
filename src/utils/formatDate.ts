const MONTHS_RU = [
  'янв',
  'фев',
  'мар',
  'апр',
  'май',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export function formatNoteDate(timestamp: number, now = Date.now()): string {
  const date = new Date(timestamp);
  const current = new Date(now);

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const time = `${hours}:${minutes}`;

  const dateDayStart = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const currentDayStart = new Date(
    current.getFullYear(),
    current.getMonth(),
    current.getDate(),
  ).getTime();

  const diffDays = Math.round((currentDayStart - dateDayStart) / DAY_MS);

  if (diffDays === 0) {
    return `Сегодня, ${time}`;
  }
  if (diffDays === 1) {
    return `Вчера, ${time}`;
  }

  const day = date.getDate();
  const month = MONTHS_RU[date.getMonth()];
  if (date.getFullYear() === current.getFullYear()) {
    return `${day} ${month}, ${time}`;
  }

  return `${day} ${month} ${date.getFullYear()}, ${time}`;
}
