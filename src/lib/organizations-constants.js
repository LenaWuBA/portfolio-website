export const ORGANIZATION_NAME_MAX_LENGTH = 100;
export const ORGANIZATION_INDUSTRY_MAX_LENGTH = 100;

export function validateOrganizationFields(name, industry) {
  const errors = {};

  if (!name) {
    errors.name = "Please enter an organization name.";
  } else if (name.length > ORGANIZATION_NAME_MAX_LENGTH) {
    errors.name = `Organization name must be ${ORGANIZATION_NAME_MAX_LENGTH} characters or fewer.`;
  }

  if (industry.length > ORGANIZATION_INDUSTRY_MAX_LENGTH) {
    errors.industry = `Industry must be ${ORGANIZATION_INDUSTRY_MAX_LENGTH} characters or fewer.`;
  }

  return errors;
}

export function normalizeOrganizationValues(body) {
  return {
    name: String(body?.name ?? "").trim(),
    industry: String(body?.industry ?? "").trim(),
  };
}
