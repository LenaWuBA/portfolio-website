export const INTERACTION_TYPES = [
  "call",
  "email",
  "meeting",
  "event",
  "other",
];

export const INTERACTION_TYPE_LABELS = {
  call: "Call",
  email: "Email",
  meeting: "Meeting",
  event: "Event",
  other: "Other",
};

export const INTERACTION_NOTES_MAX_LENGTH = 1000;

export function currentUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

export function isValidInteractionDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  return date.toISOString().slice(0, 10) === value;
}

export function validateInteractionFields(type, date, notes) {
  const errors = {};

  if (!type) {
    errors.type = "Please choose an interaction type.";
  } else if (!INTERACTION_TYPES.includes(type)) {
    errors.type = "Please choose a valid interaction type.";
  }

  if (!date) {
    errors.date = "Please enter the interaction date.";
  } else if (!isValidInteractionDate(date)) {
    errors.date =
      "Please enter a valid date in YYYY-MM-DD format, for example 2026-12-11.";
  } else if (date > currentUtcDate()) {
    errors.date = "Please enter a date that is not in the future.";
  }

  if (notes.length > INTERACTION_NOTES_MAX_LENGTH) {
    errors.notes = `Notes must be ${INTERACTION_NOTES_MAX_LENGTH} characters or fewer.`;
  }

  return errors;
}

export function normalizeInteractionValues(body) {
  return {
    type: String(body?.type ?? "").trim(),
    date: String(body?.date ?? "").trim(),
    notes: String(body?.notes ?? "").trim(),
    contactId: String(body?.contactId ?? "").trim(),
  };
}
