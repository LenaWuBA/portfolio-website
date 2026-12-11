import { readFile } from "node:fs/promises";
import path from "node:path";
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

const DATA_FILE = path.join(process.cwd(), "data", "networking.json");

async function main() {
  let records;
  try {
    const content = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed)) {
      throw new Error("data/networking.json is not an array.");
    }
    records = parsed;
  } catch (error) {
    if (error.code === "ENOENT") {
      console.log(
        "No data/networking.json found (fresh checkout). Nothing to import."
      );
      return;
    }
    throw error;
  }

  let imported = 0;
  let skipped = 0;

  for (const record of records) {
    if (!record || typeof record !== "object" || !record.id) {
      console.log("Skipping malformed record without an id.");
      skipped += 1;
      continue;
    }

    let organizationId = null;
    const companyName =
      typeof record.company === "string" ? record.company.trim() : "";
    if (companyName) {
      const organization = await prisma.organization.upsert({
        where: { name: companyName },
        update: {},
        create: { name: companyName },
      });
      organizationId = organization.id;
    }

    const contactDate =
      typeof record.contactDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(record.contactDate)
        ? new Date(`${record.contactDate}T00:00:00.000Z`)
        : null;

    const existing = await prisma.contact.findUnique({
      where: { id: record.id },
    });
    if (existing) {
      console.log(`Already present (left unchanged): contact ${record.id}`);
      skipped += 1;
      continue;
    }

    await prisma.contact.create({
      data: {
        id: record.id,
        name: typeof record.name === "string" ? record.name : "",
        organizationId,
        contactDate,
        status: STATUS_TO_DB[record.status] ?? "new",
        notes: typeof record.notes === "string" ? record.notes : "",
        createdAt: record.createdAt ? new Date(record.createdAt) : undefined,
        updatedAt: record.updatedAt ? new Date(record.updatedAt) : undefined,
      },
    });

    console.log(`Imported: contact ${record.id}`);
    imported += 1;
  }

  console.log(
    `Legacy import complete: ${imported} imported, ${skipped} skipped/already present.`
  );
}

main()
  .catch((error) => {
    console.error("Legacy import failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
