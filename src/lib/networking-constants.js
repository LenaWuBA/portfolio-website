export const NAME_MAX_LENGTH = 100;
export const COMPANY_MAX_LENGTH = 100;
export const NOTES_MAX_LENGTH = 1000;
export const JOB_TITLE_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 254;

export const NETWORKING_STATUSES = [
  "new",
  "follow-up",
  "connected",
  "archived",
];

export const NETWORKING_STATUS_LABELS = {
  new: "New Contact",
  "follow-up": "Follow-Up Needed",
  connected: "Connected",
  archived: "Archived",
};

export function currentUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

export function isValidContactDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  return date.toISOString().slice(0, 10) === value;
}

export function isValidContactEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isValidOrganizationId(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

export function validateNetworkingFields(
  name,
  company,
  contactDate,
  status,
  notes
) {
  const errors = {};

  if (!name) {
    errors.name = "Please enter a name.";
  } else if (name.length > NAME_MAX_LENGTH) {
    errors.name = `Name must be ${NAME_MAX_LENGTH} characters or fewer.`;
  }

  // Company is optional: a contact may have no organization.
  if (company.length > COMPANY_MAX_LENGTH) {
    errors.company = `Company must be ${COMPANY_MAX_LENGTH} characters or fewer.`;
  }

  if (!contactDate) {
    errors.contactDate = "Please enter the contact date.";
  } else if (!isValidContactDate(contactDate)) {
    errors.contactDate =
      "Please enter a valid date in YYYY-MM-DD format, for example 2026-11-20.";
  } else if (contactDate > currentUtcDate()) {
    errors.contactDate = "Please enter a date that is not in the future.";
  }

  if (!status) {
    errors.status = "Please choose a status.";
  } else if (!NETWORKING_STATUSES.includes(status)) {
    errors.status = "Please choose a valid status.";
  }

  if (notes.length > NOTES_MAX_LENGTH) {
    errors.notes = `Notes must be ${NOTES_MAX_LENGTH} characters or fewer.`;
  }

  return errors;
}

export function validateOptionalContactFields(values) {
  const errors = {};

  if (values.jobTitle.length > JOB_TITLE_MAX_LENGTH) {
    errors.jobTitle = `Job title must be ${JOB_TITLE_MAX_LENGTH} characters or fewer.`;
  }

  if (values.email && !isValidContactEmail(values.email)) {
    errors.email = "Please enter a valid email address.";
  } else if (values.email.length > EMAIL_MAX_LENGTH) {
    errors.email = `Email must be ${EMAIL_MAX_LENGTH} characters or fewer.`;
  }

  if (values.organizationId && !isValidOrganizationId(values.organizationId)) {
    errors.organizationId = "Please select a valid organization.";
  }

  return errors;
}

export function normalizeNetworkingValues(body) {
  return {
    name: String(body?.name ?? "").trim(),
    company: String(body?.company ?? "").trim(),
    contactDate: String(body?.contactDate ?? "").trim(),
    status: String(body?.status ?? "").trim(),
    notes: String(body?.notes ?? "").trim(),
    jobTitle: String(body?.jobTitle ?? "").trim(),
    email: String(body?.email ?? "").trim(),
    organizationId: String(body?.organizationId ?? "").trim(),
  };
}
