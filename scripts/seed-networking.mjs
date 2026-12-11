import { PrismaClient } from "@prisma/client";

try {
  process.loadEnvFile();
} catch {
  // .env is optional if DATABASE_URL is already set in the environment
}

if (!process.env.DATABASE_URL) {
  console.error(
    "DATABASE_URL is not set. Copy .env.example to .env, start the database with `docker compose up -d --wait`, and run `npx prisma migrate deploy` first."
  );
  process.exit(1);
}

const prisma = new PrismaClient();

const STATUS_TO_DB = {
  new: "new",
  "follow-up": "follow_up",
  connected: "connected",
  archived: "archived",
};

function uuid(suffix) {
  return `f3c1a2d9-0000-4000-8000-${String(suffix).padStart(12, "0")}`;
}

const organizations = [
  { id: uuid(1), name: "Meridian Analytics", industry: "Financial Services" },
  { id: uuid(2), name: "Cascade Robotics", industry: "Manufacturing" },
  { id: uuid(3), name: "Bluewood Health", industry: "Healthcare" },
];

const contacts = [
  {
    id: uuid(11),
    name: "Dana Whitfield",
    jobTitle: "Talent Acquisition Lead",
    email: "dana.whitfield@meridian.example",
    organizationName: "Meridian Analytics",
    status: "connected",
    contactDate: "2026-12-01",
    notes: "Met at the SCU career fair. Open to coffee chats with students.",
  },
  {
    id: uuid(12),
    name: "Marcus Lee",
    jobTitle: "Engineering Manager",
    email: "marcus.lee@cascaderobotics.example",
    organizationName: "Cascade Robotics",
    status: "follow-up",
    contactDate: "2026-12-05",
    notes: "Mentioned summer internship openings on the data team.",
  },
  {
    id: uuid(13),
    name: "Priya Raman",
    jobTitle: "Independent Analytics Consultant",
    email: "priya@ramanconsulting.example",
    organizationName: null,
    status: "new",
    contactDate: "2026-12-08",
    notes: "Freelance consultant; interesting BI project pipeline.",
  },
];

const interactions = [
  {
    id: uuid(21),
    type: "email",
    date: "2026-12-01",
    contactId: uuid(11),
    notes: "Introduced myself after the career fair keynote.",
  },
  {
    id: uuid(22),
    type: "call",
    date: "2026-12-05",
    contactId: uuid(12),
    notes: "Twenty-minute call about internship timelines and team structure.",
  },
  {
    id: uuid(23),
    type: "meeting",
    date: "2026-12-08",
    contactId: uuid(13),
    notes: "Coffee chat about moving from key accounts into analytics consulting.",
  },
  {
    id: uuid(24),
    type: "email",
    date: "2026-12-09",
    contactId: uuid(11),
    notes: "Sent a thank-you note and followed up with my resume.",
  },
];

async function main() {
  let created = { organizations: 0, contacts: 0, interactions: 0 };
  let skipped = { organizations: 0, contacts: 0, interactions: 0 };

  for (const org of organizations) {
    const existing = await prisma.organization.findUnique({
      where: { id: org.id },
    });
    if (existing) {
      skipped.organizations += 1;
      continue;
    }
    const duplicateName = await prisma.organization.findUnique({
      where: { name: org.name },
    });
    if (duplicateName) {
      console.log(
        `Organization "${org.name}" already exists under another id; left unchanged.`
      );
      skipped.organizations += 1;
      continue;
    }
    await prisma.organization.create({ data: org });
    created.organizations += 1;
    console.log(`Seeded organization: ${org.name}`);
  }

  for (const contact of contacts) {
    const existing = await prisma.contact.findUnique({
      where: { id: contact.id },
    });
    if (existing) {
      skipped.contacts += 1;
      continue;
    }
    await prisma.contact.create({
      data: {
        id: contact.id,
        name: contact.name,
        jobTitle: contact.jobTitle,
        email: contact.email,
        organizationId: contact.organizationName
          ? (await prisma.organization.findUnique({ where: { name: contact.organizationName } }))
              ?.id ?? null
          : null,
        status: STATUS_TO_DB[contact.status] ?? "new",
        contactDate: new Date(`${contact.contactDate}T00:00:00.000Z`),
        notes: contact.notes,
      },
    });
    created.contacts += 1;
    console.log(`Seeded contact: ${contact.name}`);
  }

  for (const interaction of interactions) {
    const existing = await prisma.interaction.findUnique({
      where: { id: interaction.id },
    });
    if (existing) {
      skipped.interactions += 1;
      continue;
    }
    const contactExists = await prisma.contact.findUnique({
      where: { id: interaction.contactId },
    });
    if (!contactExists) {
      console.log(
        `Skipping interaction ${interaction.id}: referenced contact does not exist.`
      );
      skipped.interactions += 1;
      continue;
    }
    await prisma.interaction.create({
      data: {
        id: interaction.id,
        type: interaction.type,
        date: new Date(`${interaction.date}T00:00:00.000Z`),
        notes: interaction.notes,
        contactId: interaction.contactId,
      },
    });
    created.interactions += 1;
    console.log(`Seeded interaction: ${interaction.type} on ${interaction.date}`);
  }

  console.log(
    `Seed complete. Created: ${created.organizations} organization(s), ${created.contacts} contact(s), ${created.interactions} interaction(s). Already present: ${skipped.organizations}/${skipped.contacts}/${skipped.interactions}.`
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
