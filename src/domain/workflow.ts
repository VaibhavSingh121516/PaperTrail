export const stages = [
  "Received",
  "Documents checked",
  "Submitted",
  "Issued",
  "Delivered",
] as const;
export const statuses = [...stages, "On hold"] as const;
export const serviceTargets = {
  POLICE_CERT: 10,
  APOSTILLE: 7,
  FINGERPRINT: 3,
} as const;
export const today = "2027-01-11";

export function nextStage(status: string | null) {
  const index = stages.findIndex((stage) => stage === status);
  return index < 0 ? undefined : stages[index + 1];
}

export function isHeld(status: string | null) {
  return status === "On hold";
}

export function transition(
  previous: string | null,
  target: string,
  reason: string,
  resumeStage: string | null,
) {
  if (isHeld(previous)) {
    if (target !== "Resume" || !nextStage(resumeStage) || !resumeStage)
      throw new Error("Resume requires a known previous stage.");
    return { status: resumeStage, resumeStage: null, reason: null };
  }
  const next = nextStage(previous);
  if (!next) throw new Error("This stage has no available transition.");
  if (target === "On hold") {
    if (!reason.trim() || reason.trim().length > 1000)
      throw new Error("Enter a hold reason of 1–1000 characters.");
    return { status: target, resumeStage: previous, reason: reason.trim() };
  }
  if (target !== next) throw new Error("Select the next sequential stage.");
  return { status: next, resumeStage: null, reason: null };
}

export function addWorkingDays(start: string, days: number) {
  const date = new Date(start + "T00:00:00Z");
  while (days > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) days--;
  }
  return date.toISOString().slice(0, 10);
}

export function urgency(due: string | null) {
  if (!due) return "Unknown";
  if (due < today) return "Late";
  return due <= addWorkingDays(today, 2) ? "At risk" : "On track";
}

type Candidate = {
  id: string;
  reference: string;
  status: string | null;
  slaDue: string | null;
  customerDeadline: string | null;
};
export function priorities(rows: Candidate[]) {
  const actionable = [],
    blocked = [];
  for (const row of rows) {
    if (!isHeld(row.status) && !nextStage(row.status)) continue;
    const { slaDue, customerDeadline } = row;
    const due = [slaDue, customerDeadline]
      .filter((d): d is string => !!d)
      .sort()[0];
    if (!due) continue;
    const risk = urgency(due);
    const basis =
      due === slaDue && due === customerDeadline
        ? "SLA and customer deadline"
        : due === slaDue
          ? "SLA deadline"
          : "Customer deadline";
    const held = isHeld(row.status);
    const item = {
      id: row.id,
      reference: row.reference,
      due,
      explanation: `${basis} ${due} · ${risk}. ${held ? "Resolve the hold." : "Next stage: " + nextStage(row.status) + "."}`,
    };
    if (!held) actionable.push(item);
    else if (risk === "Late" || risk === "At risk") blocked.push(item);
  }
  const compare = (
    a: { due: string; reference: string },
    b: { due: string; reference: string },
  ) => a.due.localeCompare(b.due) || a.reference.localeCompare(b.reference);
  return {
    actionable: actionable.sort(compare).slice(0, 10),
    blocked: blocked.sort(compare),
  };
}
