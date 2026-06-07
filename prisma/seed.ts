import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to seed the database.");
  }

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });
  const prisma = new PrismaClient({ adapter });

  try {
    const adminEmail = "eiksai88810@gmail.com";
    
    console.log(`Seeding database...`);

    const admin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        role: "SUPER_ADMIN",
        isActive: true,
      },
      create: {
        email: adminEmail,
        name: "Admin User",
        role: "SUPER_ADMIN",
        isActive: true,
      },
    });

    console.log(`Successfully seeded/updated admin user: ${admin.email}`);
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
