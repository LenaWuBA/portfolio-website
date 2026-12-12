import prisma from "./prisma";
import {
  NAME_MAX_LENGTH,
  COMPANY_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  JOB_TITLE_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
} from "./networking-constants";
import { INTERACTION_NOTES_MAX_LENGTH } from "./interactions-constants";

const STATUS_TO_DB = {
  new: "new",
  "follow-up": "follow_up",
  connected: "connected",
  archived: "archived",
};

const STATUS_TO_API = {
  new: "new",
  follow_up: "follow-up",
  connected: "connected",
  archived: "archived",
};

export function logApiRequest(method, endpoint, status) {
  console.log(`[networking-api] ${method} ${endpoint} -> ${status}`);
}

function toDateString(date) {
  return date ? date.toISOString().slice(0, 10) : "";
}

function toApiInteraction(interaction) {
  return {
    id: interaction.id,
    type: interaction.type,
    date: toDateString(interaction.date),
    notes: interaction.notes ?? "",
    contactId: interaction.contactId,
    contactName: interaction.contact?.name,
    createdAt: interaction.createdAt.toISOString(),
    updatedAt: interaction.updatedAt.toISOString(),
  };
}

function calculateLastContactDate(contact) {
  let latest = toDateString(contact.contactDate) || null;
  for (const interaction of contact.interactions ?? []) {
    const date = toDateString(interaction.date);
    if (date && (!latest || date > latest)) {
      latest = date;
    }
  }
  return latest;
}

function toApiContact(contact) {
  return {
    id: contact.id,
    name: contact.name,
    jobTitle: contact.jobTitle ?? "",
    email: contact.email ?? "",
    company: contact.organization?.name ?? "",
    contactDate: toDateString(contact.contactDate),
    lastContactDate: calculateLastContactDate(contact),
    status: STATUS_TO_API[contact.status] ?? contact.status,
    notes: contact.notes ?? "",
    organizationId: contact.organizationId ?? "",
    organization: contact.organization
      ? { id: contact.organization.id, name: contact.organization.name }
      : null,
    interactions: (contact.interactions ?? []).map(toApiInteraction),
    createdAt: contact.createdAt.toISOString(),
    updatedAt: contact.updatedAt.toISOString(),
  };
}

function toApiOrganization(organization) {
  return {
    id: organization.id,
    name: organization.name,
    industry: organization.industry ?? "",
    contactCount: organization._count?.contacts,
    createdAt: organization.createdAt.toISOString(),
    updatedAt: organization.updatedAt.toISOString(),
  };
}

function toDateOrNull(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function findOrCreateOrganization(name) {
  const orgName = String(name).trim().slice(0, COMPANY_MAX_LENGTH);
  return prisma.organization.upsert({
    where: { name: orgName },
    update: {},
    create: { name: orgName },
  });
}

async function resolveOrganization(values) {
  if (values.organizationId) {
    return prisma.organization.findUnique({
      where: { id: values.organizationId },
    });
  }
  if (!values.company) {
    return null;
  }
  return findOrCreateOrganization(values.company);
}

export async function readNetworkingContacts() {
  const contacts = await prisma.contact.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: {
      organization: true,
      interactions: {
        orderBy: [{ date: "desc" }, { createdAt: "asc" }],
      },
    },
  });
  return contacts.map(toApiContact);
}

export async function getNetworkingContactById(id) {
  const contact = await prisma.contact.findUnique({
    where: { id },
    include: {
      organization: true,
      interactions: {
        orderBy: [{ date: "desc" }, { createdAt: "asc" }],
      },
    },
  });
  return contact ? toApiContact(contact) : null;
}

export async function createNetworkingContact(values) {
  const organization = await resolveOrganization(values);
  if (values.organizationId && !organization) {
    throw new Error("Referenced organization does not exist.");
  }
  const contact = await prisma.contact.create({
    data: {
      name: values.name.slice(0, NAME_MAX_LENGTH),
      jobTitle: values.jobTitle
        ? values.jobTitle.slice(0, JOB_TITLE_MAX_LENGTH)
        : null,
      email: values.email ? values.email.slice(0, EMAIL_MAX_LENGTH) : null,
      organizationId: organization?.id ?? null,
      contactDate: toDateOrNull(values.contactDate),
      status: STATUS_TO_DB[values.status] ?? "new",
      notes: values.notes.slice(0, NOTES_MAX_LENGTH),
    },
    include: { organization: true, interactions: true },
  });
  return toApiContact(contact);
}

export async function updateNetworkingContact(id, values) {
  const existing = await prisma.contact.findUnique({ where: { id } });
  if (!existing) {
    return null;
  }
  const organization = await resolveOrganization(values);
  if (values.organizationId && !organization) {
    throw new Error("Referenced organization does not exist.");
  }
  const contact = await prisma.contact.update({
    where: { id },
    data: {
      name: values.name.slice(0, NAME_MAX_LENGTH),
      jobTitle: values.jobTitle
        ? values.jobTitle.slice(0, JOB_TITLE_MAX_LENGTH)
        : null,
      email: values.email ? values.email.slice(0, EMAIL_MAX_LENGTH) : null,
      organizationId: organization?.id ?? null,
      contactDate: toDateOrNull(values.contactDate),
      status: STATUS_TO_DB[values.status] ?? "new",
      notes: values.notes.slice(0, NOTES_MAX_LENGTH),
    },
    include: {
      organization: true,
      interactions: {
        orderBy: [{ date: "desc" }, { createdAt: "asc" }],
      },
    },
  });
  return toApiContact(contact);
}

export async function deleteNetworkingContact(id) {
  const result = await prisma.contact.deleteMany({ where: { id } });
  return result.count > 0;
}

export async function organizationExists(id) {
  const count = await prisma.organization.count({ where: { id } });
  return count > 0;
}

export async function listOrganizations() {
  const organizations = await prisma.organization.findMany({
    orderBy: [{ name: "asc" }],
    include: { _count: { select: { contacts: true } } },
  });
  return organizations.map(toApiOrganization);
}

export async function getOrganizationById(id) {
  const organization = await prisma.organization.findUnique({
    where: { id },
    include: {
      _count: { select: { contacts: true } },
      contacts: {
        orderBy: [{ name: "asc" }],
        include: { organization: true, interactions: true },
      },
    },
  });
  if (!organization) {
    return null;
  }
  return {
    ...toApiOrganization(organization),
    contacts: organization.contacts.map(toApiContact),
  };
}

export async function createOrganization(values) {
  const organization = await prisma.organization.create({
    data: {
      name: values.name.slice(0, COMPANY_MAX_LENGTH),
      industry: values.industry
        ? values.industry.slice(0, COMPANY_MAX_LENGTH)
        : null,
    },
    include: { _count: { select: { contacts: true } } },
  });
  return toApiOrganization(organization);
}

export async function updateOrganization(id, values) {
  const existing = await prisma.organization.findUnique({ where: { id } });
  if (!existing) {
    return null;
  }
  const organization = await prisma.organization.update({
    where: { id },
    data: {
      name: values.name.slice(0, COMPANY_MAX_LENGTH),
      industry: values.industry
        ? values.industry.slice(0, COMPANY_MAX_LENGTH)
        : null,
    },
    include: { _count: { select: { contacts: true } } },
  });
  return toApiOrganization(organization);
}

export async function deleteOrganization(id) {
  const result = await prisma.organization.deleteMany({ where: { id } });
  return result.count > 0;
}

export async function listInteractions(contactId = null) {
  const interactions = await prisma.interaction.findMany({
    where: contactId ? { contactId } : undefined,
    orderBy: [{ date: "desc" }, { createdAt: "asc" }],
    include: { contact: { select: { name: true } } },
  });
  return interactions.map(toApiInteraction);
}

export async function getInteractionById(id) {
  const interaction = await prisma.interaction.findUnique({
    where: { id },
    include: { contact: { select: { name: true } } },
  });
  return interaction ? toApiInteraction(interaction) : null;
}

export async function createInteraction(values) {
  const interaction = await prisma.interaction.create({
    data: {
      type: values.type,
      date: new Date(`${values.date}T00:00:00.000Z`),
      notes: values.notes.slice(0, INTERACTION_NOTES_MAX_LENGTH),
      contactId: values.contactId,
    },
    include: { contact: { select: { name: true } } },
  });
  return toApiInteraction(interaction);
}

export async function updateInteraction(id, values) {
  const existing = await prisma.interaction.findUnique({ where: { id } });
  if (!existing) {
    return null;
  }
  const interaction = await prisma.interaction.update({
    where: { id },
    data: {
      type: values.type,
      date: new Date(`${values.date}T00:00:00.000Z`),
      notes: values.notes.slice(0, INTERACTION_NOTES_MAX_LENGTH),
      contactId: values.contactId,
    },
    include: { contact: { select: { name: true } } },
  });
  return toApiInteraction(interaction);
}

export async function deleteInteraction(id) {
  const result = await prisma.interaction.deleteMany({ where: { id } });
  return result.count > 0;
}
