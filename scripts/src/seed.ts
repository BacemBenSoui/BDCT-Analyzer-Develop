import { db, usersTable, structuresTable } from "@workspace/db";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";

async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}

async function seed() {
  console.log("🌱 Seeding BDCT database...");

  // Admin user
  const adminId = "admin-bdct-001";
  const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.id, adminId) });
  if (!existing) {
    const passwordHash = await hashPassword("BDCTAdmin2025!");
    await db.insert(usersTable).values({
      id: adminId,
      email: "admin@bdct.tn",
      passwordHash,
      role: "SUPER_ADMIN",
      structureId: null,
      mustChangePassword: "false",
    }).onConflictDoNothing();
    console.log("✅ Admin user created: admin@bdct.tn / BDCTAdmin2025!");
  } else {
    console.log("ℹ️  Admin user already exists");
  }

  // Demo structures
  const demoStructures = [
    {
      id: "struct-commune-tunis-001",
      name: "Commune de Tunis",
      type: "COMMUNE" as const,
      status: "ACTIVE" as const,
      assignedModels: ["M1", "M2", "M3"],
      city: "Tunis",
      region: "Grand Tunis",
      referentEmail: "commune.tunis@bdct.tn",
    },
    {
      id: "struct-pme-sfax-001",
      name: "PME Sfax Digital",
      type: "PME" as const,
      status: "ACTIVE" as const,
      assignedModels: ["M1", "M2"],
      city: "Sfax",
      region: "Sfax",
      referentEmail: "pme.sfax@bdct.tn",
    },
    {
      id: "struct-org-pub-sousse-001",
      name: "Organisation Publique Sousse",
      type: "ORG_PUB" as const,
      status: "ACTIVE" as const,
      assignedModels: ["M1"],
      city: "Sousse",
      region: "Sahel",
      referentEmail: "org.sousse@bdct.tn",
    },
  ];

  for (const struct of demoStructures) {
    const existingStruct = await db.query.structuresTable.findFirst({ where: eq(structuresTable.id, struct.id) });
    if (!existingStruct) {
      const { referentEmail, ...structData } = struct;
      await db.insert(structuresTable).values(structData).onConflictDoNothing();
      console.log(`✅ Structure created: ${struct.name}`);

      // Create referent user for each structure
      const userId = uuidv4();
      const passwordHash = await hashPassword("Demo2025!");
      await db.insert(usersTable).values({
        id: userId,
        email: referentEmail,
        passwordHash,
        role: "STRUCTURE_USER",
        structureId: struct.id,
        mustChangePassword: "false",
      }).onConflictDoNothing();
      console.log(`   └─ User created: ${referentEmail} / Demo2025!`);
    } else {
      console.log(`ℹ️  Structure already exists: ${struct.name}`);
    }
  }

  console.log("\n✅ Seed complete!\n");
  console.log("Credentials:");
  console.log("  Super Admin: admin@bdct.tn / BDCTAdmin2025!");
  console.log("  Demo User 1: commune.tunis@bdct.tn / Demo2025!");
  console.log("  Demo User 2: pme.sfax@bdct.tn / Demo2025!");
  console.log("  Demo User 3: org.sousse@bdct.tn / Demo2025!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
