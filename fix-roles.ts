import prisma from './lib/prisma';

async function main() {
  const result = await prisma.$executeRawUnsafe(`UPDATE User SET role = 'SUPER_ADMIN' WHERE role = 'ADMIN'`);
  console.log(`Updated ${result} users.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
