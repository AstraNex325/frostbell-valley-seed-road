// roadRecorder: the trip journal — route choices, fordings, flood road, damage, rests and
// repairs, each stamped with the season hour. Shown on the settlement card after a delivery.

export function createRoadRecorder() {
  return { events: [] };
}

export function recordEvent(recorder, hour, kind, text) {
  const event = { hour: Math.round(hour * 10) / 10, kind, text };
  recorder.events.push(event);
  if (recorder.events.length > 240) recorder.events.splice(0, recorder.events.length - 240);
  return event;
}

export function eventsSince(recorder, hour) {
  return recorder.events.filter((e) => e.hour >= hour);
}

export function formatHour(hour) {
  const total = 6 + hour; // season starts Day 1 06:00
  const day = Math.floor(total / 24) + 1;
  const clock = Math.floor(total % 24);
  const mins = Math.floor((total % 1) * 60);
  return `Day ${day} ${String(clock).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}
