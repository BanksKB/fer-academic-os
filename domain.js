export const STATUS = Object.freeze({
  SUGGESTED: "suggested",
  CONFIRMED: "confirmed",
  PLANNED: "planned",
  IN_PROGRESS: "in-progress",
  SUBMITTED: "submitted",
  SUBMITTED_VERIFIED: "submitted-verified",
  GRADED: "graded",
  COMPLETED: "completed"
});

export const ACTIVE_OBLIGATION_STATUSES = new Set([
  STATUS.SUGGESTED,
  STATUS.CONFIRMED,
  STATUS.PLANNED,
  STATUS.IN_PROGRESS,
  STATUS.SUBMITTED
]);

const DAY_MS = 24 * 60 * 60 * 1000;

export function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, Number(value) || 0));
}

export function toDate(value) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function startOfDay(date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function addDays(date, amount) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

export function courseEarnedScore(course) {
  if (!Array.isArray(course.assessmentGroups)) return Number(course.earnedScore) || 0;
  return course.assessmentGroups.reduce((total, group) => {
    if (Array.isArray(group.items) && group.items.length) {
      return total + group.items.reduce((sum, item) => sum + (item.scoreStatus === "graded" ? Number(item.earnedPoints) || 0 : 0), 0);
    }
    return total + (group.scoreStatus === "graded" ? Number(group.earnedPoints) || 0 : Number(group.earnedPoints) || 0);
  }, 0);
}

export function gradeForPoints(course, points = courseEarnedScore(course)) {
  if (course.rulesStatus === "unprocessed") {
    return { grade: null, tone: "unknown", label: "Pravila nisu obrađena" };
  }

  const bands = [...(course.gradeBands || [])].sort((a, b) => a.minimumPoints - b.minimumPoints);
  if (!bands.length) {
    if (course.passMinimumPoints === null || course.passMinimumPoints === undefined || course.passMinimumPoints === "") {
      return { grade: null, tone: "unknown", label: "Rasponi ocjena nisu potvrđeni" };
    }
    const passMinimum = Number(course.passMinimumPoints);
    if (!Number.isFinite(passMinimum)) return { grade: null, tone: "unknown", label: "Rasponi ocjena nisu potvrđeni" };
    return points >= passMinimum
      ? { grade: 2, tone: "grade-2", label: "Prolaz osiguran" }
      : { grade: null, tone: "below-pass", label: "Ispod praga prolaza" };
  }

  let achieved = null;
  for (const band of bands) {
    if (points >= band.minimumPoints) achieved = band;
  }
  if (!achieved) return { grade: null, tone: "below-pass", label: "Ispod praga prolaza" };
  return { grade: achieved.grade, tone: `grade-${achieved.grade}`, label: `Osigurana ocjena ${achieved.grade}` };
}

export function gradeForRatio(course, ratio) {
  if (!Number.isFinite(ratio) || course.rulesStatus === "unprocessed") {
    return { grade: null, tone: "unknown", label: "Trend još nije dostupan" };
  }
  const scaledPoints = ratio * (Number(course.maximumScore) || 100);
  const result = gradeForPoints(course, scaledPoints);
  return result.grade
    ? { ...result, label: `Tempo za ocjenu ${result.grade}` }
    : { ...result, label: "Tempo je ispod prolaza" };
}

export function itemIsResolved(item, now = new Date()) {
  if (item.scoreStatus === "graded") return true;
  const due = toDate(item.dueAt || item.dueDate);
  const missed = due && due < now && ["not-submitted", "missed"].includes(item.submissionStatus);
  return Boolean(missed);
}

export function groupTrend(group, course, now = new Date()) {
  const items = Array.isArray(group.items) ? group.items : [];
  let resolvedMaximum = 0;
  let earned = 0;
  let pendingMaximum = 0;
  let openMaximum = 0;

  if (items.length) {
    for (const item of items) {
      const maximum = Number(item.maximumPoints) || 0;
      if (item.scoreStatus === "pending") {
        pendingMaximum += maximum;
      } else if (itemIsResolved(item, now)) {
        resolvedMaximum += maximum;
        earned += item.scoreStatus === "graded" ? Number(item.earnedPoints) || 0 : 0;
      } else {
        openMaximum += maximum;
      }
    }
  } else if (group.scoreStatus === "graded") {
    resolvedMaximum = Number(group.maximumPoints) || 0;
    earned = Number(group.earnedPoints) || 0;
  } else if (group.scoreStatus === "pending") {
    pendingMaximum = Number(group.maximumPoints) || 0;
  } else {
    openMaximum = Number(group.maximumPoints) || 0;
  }

  const ratio = resolvedMaximum > 0 ? earned / resolvedMaximum : null;
  return {
    earned,
    resolvedMaximum,
    pendingMaximum,
    openMaximum,
    ratio,
    band: gradeForRatio(course, ratio)
  };
}

export function courseGateProblems(course, now = new Date()) {
  const problems = [];
  for (const group of course.assessmentGroups || []) {
    const requirement = group.requirement || {};
    const items = group.items || [];
    const missedRequired = items.filter(item => {
      if (!item.required) return false;
      const due = toDate(item.dueAt || item.dueDate);
      return due && due < now && ["not-submitted", "missed"].includes(item.submissionStatus);
    });
    if (requirement.allItemsRequired && missedRequired.length) {
      problems.push(`${group.title}: propuštena je obvezna predaja`);
    }
    if (requirement.allDefensesRequired && items.some(item => item.defenseStatus === "missed")) {
      problems.push(`${group.title}: nedostaje obvezna obrana`);
    }
    const minimum = Number(requirement.minimumPoints ?? group.thresholdPoints);
    const earned = items.length
      ? items.reduce((sum, item) => sum + (item.scoreStatus === "graded" ? Number(item.earnedPoints) || 0 : 0), 0)
      : Number(group.earnedPoints) || 0;
    const remaining = items.length
      ? items.filter(item => !itemIsResolved(item, now)).reduce((sum, item) => sum + (Number(item.maximumPoints) || 0), 0)
      : (Number(group.maximumPoints) || 0) - earned;
    if (Number.isFinite(minimum) && earned + remaining < minimum) {
      problems.push(`${group.title}: prag više nije matematički dostižan`);
    }
  }
  return problems;
}

export function courseScoreState(course, now = new Date()) {
  const earned = courseEarnedScore(course);
  const base = gradeForPoints(course, earned);
  const gateProblems = courseGateProblems(course, now);
  if (base.tone === "below-pass" && gateProblems.length) {
    return { ...base, tone: "critical", label: "Prolaz je ugrožen", reasons: gateProblems, earned };
  }
  return { ...base, reasons: gateProblems, earned };
}

export function obligationRisk(obligation, course, now = new Date()) {
  if (!ACTIVE_OBLIGATION_STATUSES.has(obligation.status)) {
    return { score: 0, level: "settled", reasons: ["Obaveza više nije aktivna"] };
  }

  const reasons = [];
  let score = 0;
  const due = toDate(obligation.dueAt || obligation.dueDate);
  const days = due ? (due.getTime() - now.getTime()) / DAY_MS : null;

  if (days !== null && days < 0) {
    score += 100;
    reasons.push("Rok je prošao");
  } else if (days !== null && days <= 1) {
    score += 58;
    reasons.push("Rok je unutar 24 sata");
  } else if (days !== null && days <= 3) {
    score += 42;
    reasons.push("Rok je unutar tri dana");
  } else if (days !== null && days <= 7) {
    score += 24;
    reasons.push("Rok je ovaj tjedan");
  } else if (days === null) {
    score += 8;
    reasons.push("Točan rok nije potvrđen");
  }

  if (obligation.requirementImpact === "course-gate") {
    score += 38;
    reasons.push("Bez ovoga nije moguće zadovoljiti uvjet kolegija");
  } else if (obligation.requirementImpact === "component-threshold") {
    score += 25;
    reasons.push("Utječe na još neostvaren prag komponente");
  } else if (obligation.mandatory) {
    score += 14;
    reasons.push("Obaveza je obvezna");
  }

  const remaining = Number(obligation.remainingMinutes ?? obligation.estimatedMinutes) || 0;
  if (remaining >= 360 && days !== null && days <= 5) {
    score += 20;
    reasons.push("Preostalo je mnogo rada za raspoloživo vrijeme");
  }

  if (course) {
    const pass = gradeForPoints(course, courseEarnedScore(course));
    if (!pass.grade && obligation.requirementImpact === "component-threshold") score += 10;
  }

  const level = score >= 80 ? "critical" : score >= 50 ? "high" : score >= 25 ? "medium" : "normal";
  return { score, level, reasons, daysUntilDue: days };
}

export function obligationBucket(obligation, now = new Date()) {
  const due = toDate(obligation.dueAt || obligation.dueDate);
  if (!due) return "later";
  const today = startOfDay(now);
  const dueDay = startOfDay(due);
  const difference = Math.round((dueDay - today) / DAY_MS);
  if (difference < 0) return "blocking";
  if (difference === 0) return "today";
  if (difference <= 3) return "next-three-days";
  if (difference <= 7) return "this-week";
  return "later";
}

export function rankedObligations(state, now = new Date(), horizonDays = 14) {
  const courseMap = new Map(state.courses.map(course => [course.id, course]));
  return state.obligations
    .filter(item => ACTIVE_OBLIGATION_STATUSES.has(item.status))
    .map(item => ({ ...item, risk: obligationRisk(item, courseMap.get(item.courseId), now), bucket: obligationBucket(item, now) }))
    .filter(item => item.bucket === "blocking" || item.risk.daysUntilDue === null || item.risk.daysUntilDue <= horizonDays)
    .sort((a, b) => b.risk.score - a.risk.score || (toDate(a.dueAt || a.dueDate)?.getTime() || Infinity) - (toDate(b.dueAt || b.dueDate)?.getTime() || Infinity));
}

export function eventOccursOn(event, date) {
  if (event.date) return event.date === localDateKey(date);
  if (event.recurrence?.dayOfWeek) {
    const isoDay = date.getDay() === 0 ? 7 : date.getDay();
    return isoDay === Number(event.recurrence.dayOfWeek);
  }
  return false;
}

export function workMinutesForDate(state, date) {
  const key = localDateKey(date);
  return state.workSessions
    .filter(session => session.date === key && !["rejected", "missed"].includes(session.status))
    .reduce((total, session) => total + (Number(session.durationMinutes) || 0), 0);
}

export function fixedMinutesForDate(state, date) {
  return state.calendarEvents
    .filter(event => eventOccursOn(event, date) && event.startTime && event.endTime)
    .reduce((total, event) => total + timeDifference(event.startTime, event.endTime), 0);
}

export function timeDifference(start, end) {
  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);
  return Math.max(0, (endHour * 60 + endMinute) - (startHour * 60 + startMinute));
}

export function workloadForDate(state, date) {
  const isoDay = date.getDay() === 0 ? 7 : date.getDay();
  const template = state.capacityTemplate.find(item => Number(item.dayOfWeek) === isoDay) || {};
  const capacity = (Number(template.deepMinutes) || 0) + (Number(template.normalMinutes) || 0) + (Number(template.interruptedMinutes) || 0);
  const fixed = fixedMinutesForDate(state, date);
  const planned = workMinutesForDate(state, date);
  const loadRatio = capacity > 0 ? (fixed + planned) / capacity : fixed + planned > 0 ? 1 : 0;
  return { capacity, fixed, planned, loadRatio, tone: loadRatio >= 1 ? "critical" : loadRatio >= 0.75 ? "crowded" : "normal" };
}

function minutesToTime(minutes) {
  const normalized = Math.max(0, Math.min(23 * 60 + 59, minutes));
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

export function suggestWorkSessions(state, now = new Date(), horizonDays = 14) {
  const ranked = rankedObligations(state, now, horizonDays)
    .filter(item => item.status !== STATUS.SUGGESTED && Number(item.remainingMinutes ?? item.estimatedMinutes) > 0);
  const newSessions = [];
  const allocatedByDay = new Map();
  const existingByTask = new Map();
  for (const session of state.workSessions) {
    if (["rejected", "missed"].includes(session.status)) continue;
    existingByTask.set(session.obligationId, (existingByTask.get(session.obligationId) || 0) + (Number(session.durationMinutes) || 0));
    allocatedByDay.set(session.date, (allocatedByDay.get(session.date) || 0) + (Number(session.durationMinutes) || 0));
  }

  for (const obligation of ranked) {
    let remaining = Math.max(0, Number(obligation.remainingMinutes ?? obligation.estimatedMinutes) - (existingByTask.get(obligation.id) || 0));
    const due = toDate(obligation.dueAt || obligation.dueDate) || addDays(now, horizonDays);
    for (let offset = 0; remaining > 0 && offset <= horizonDays; offset += 1) {
      const date = addDays(startOfDay(now), offset);
      if (date > due) break;
      const key = localDateKey(date);
      const isoDay = date.getDay() === 0 ? 7 : date.getDay();
      const template = state.capacityTemplate.find(item => Number(item.dayOfWeek) === isoDay);
      if (!template) continue;
      const totalCapacity = (Number(template.deepMinutes) || 0) + (Number(template.normalMinutes) || 0) + (Number(template.interruptedMinutes) || 0);
      const used = allocatedByDay.get(key) || 0;
      const available = Math.max(0, totalCapacity - used - fixedMinutesForDate(state, date));
      if (available < 30) continue;
      const duration = Math.min(120, remaining, available);
      const startMinutes = 18 * 60 + Math.min(used, 120);
      newSessions.push({
        id: `proposal-${obligation.id}-${key}-${newSessions.length + 1}`,
        obligationId: obligation.id,
        courseId: obligation.courseId,
        date: key,
        startTime: minutesToTime(startMinutes),
        durationMinutes: duration,
        actualMinutes: null,
        status: "proposed",
        workContext: obligation.workContext || "normal-work",
        createdBy: "workload-engine"
      });
      allocatedByDay.set(key, used + duration);
      remaining -= duration;
    }
  }
  return newSessions;
}
