import prisma from "./prisma";
import {
  NAME_MAX_LENGTH,
  COMPANY_MAX_LENGTH,
  NOTES_MAX_LENGTH,
} from "./networking-constants";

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

function toApiContact(contact) {
  return {
    id: contact.id,
    name: contact.name,
    company: contact.organization?.name ?? "",
    contactDate: contact.contactDate
      ? contact.contactDate.toISOString().slice(0, 10)
      : "",
    status: STATUS_TO_API[contact.status] ?? contact.status,
    notes: contact.notes ?? "",
    createdAt: contact.createdAt.toISOString(),
    updatedAt: contact.updatedAt.toISOString(),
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

export async function readNetworkingContacts() {
  const contacts = await prisma.contact.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { organization: true },
  });
  return contacts.map(toApiContact);
}

export async function getNetworkingContactById(id) {
  const contact = await prisma.contact.findUnique({
    where: { id },
    include: { organization: true },
  });
  return contact ? toApiContact(contact) : null;
}

export async function createNetworkingContact(values) {
  const organization = await findOrCreateOrganization(values.company);
  const contact = await prisma.contact.create({
    data: {
      name: values.name.slice(0, NAME_MAX_LENGTH),
      organizationId: organization.id,
      contactDate: toDateOrNull(values.contactDate),
      status: STATUS_TO_DB[values.status] ?? "new",
      notes: values.notes.slice(0, NOTES_MAX_LENGTH),
    },
    include: { organization: true },
  });
  return toApiContact(contact);
}

export async function updateNetworkingContact(id, values) {
  const existing = await prisma.contact.findUnique({ where: { id } });
  if (!existing) {
    return null;
  }
  const organization = await findOrCreateOrganization(values.company);
  const contact = await prisma.contact.update({
    where: { id },
    data: {
      name: values.name.slice(0, NAME_MAX_LENGTH),
      organizationId: organization.id,
      contactDate: toDateOrNull(values.contactDate),
      status: STATUS_TO_DB[values.status] ?? "new",
      notes: values.notes.slice(0, NOTES_MAX_LENGTH),
    },
    include: { organization: true },
  });
  return toApiContact(contact);
}

export async function deleteNetworkingContact(id) {
  const result = await prisma.contact.deleteMany({ where: { id } });
  return result.count > 0;
}
