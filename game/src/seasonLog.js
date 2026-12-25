// seasonLog: the career record of one thaw season — every delivery, grade and coin,
// kept on the map screen and the settlement card so the whole run reads at a glance.

export function createSeasonLog() {
  return { entries: [], totalEarned: 0, totalSpent: 0 };
}

export function logDelivery(log, { villageName, grade, score, pay, moisture, hour }) {
  const entry = { villageName, grade, score, pay, moisture: Math.round(moisture), hour: Math.round(hour * 10) / 10 };
  log.entries.push(entry);
  log.totalEarned += pay;
  return entry;
}

export function logSpend(log, coins) {
  log.totalSpent += coins;
}

export function seasonSummary(log, deliveredCount, targetCount) {
  const grades = log.entries.map((e) => e.grade).join(' ') || '—';
  return {
    delivered: deliveredCount,
    target: targetCount,
    grades,
    earned: log.totalEarned,
    spent: log.totalSpent,
    bestGrade: log.entries.length
      ? log.entries.map((e) => e.grade).sort()[0]
      : '—',
  };
}
