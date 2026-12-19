/** A calendar file (.ics) for one session, with a reminder the day before. */
export function sessionIcs(input: {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  title: string;
  place: string;
  details: string;
}): string {
  const stamp = (time: string) => `${input.date.replaceAll("-", "")}T${time.replace(":", "")}00`;
  const escape = (value: string) => value.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Climbing Secret Santa//EN",
    "BEGIN:VEVENT",
    `UID:${input.id}@climbing-secret-santa`,
    `DTSTAMP:${stamp(input.startTime)}Z`,
    `DTSTART:${stamp(input.startTime)}`,
    `DTEND:${stamp(input.endTime)}`,
    `SUMMARY:${escape(input.title)}`,
    `LOCATION:${escape(input.place)}`,
    `DESCRIPTION:${escape(input.details)}`,
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(`Tomorrow: ${input.title}. Don't forget the present!`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** "Add to Google Calendar" link for the same session. */
export function googleCalendarUrl(input: { date: string; startTime: string; endTime: string; title: string; place: string; details: string }): string {
  const stamp = (time: string) => `${input.date.replaceAll("-", "")}T${time.replace(":", "")}00`;
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    dates: `${stamp(input.startTime)}/${stamp(input.endTime)}`,
    location: input.place,
    details: input.details,
  })}`;
}
