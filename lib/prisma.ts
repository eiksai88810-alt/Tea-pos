import { PrismaClient } from "../app/generated/prisma/client"; // ✅ CRITICAL: Include /client
import { PrismaPg } from "@prisma/adapter-pg";
import { auditContext } from "./auditContext";

/**
 * Prisma 7+ Client Initialization
 * Uses the PostgreSQL adapter configured by DATABASE_URL.
 * Implements a singleton pattern for Next.js development.
 */

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required to connect to the database.");
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const basePrisma = new PrismaClient({ adapter });

const prismaWithAudit = basePrisma.$extends({
  query: {
    order: {
      async create({ args, query }) {
        const result = await query(args);
        const store = auditContext.getStore();
        if (store?.userId) {
          await basePrisma.auditLog.create({
            data: {
              userId: store.userId,
              action: "CREATE_ORDER",
              orderId: result.id,
              details: { before: null, after: result }
            }
          });
        }
        return result;
      },
      async update({ args, query }) {
        const store = auditContext.getStore();
        let before = null;
        if (store?.userId && args.where.id) {
          before = await basePrisma.order.findUnique({ where: { id: args.where.id as string } });
        }
        const result = await query(args);
        if (store?.userId && args.where.id) {
          await basePrisma.auditLog.create({
            data: {
              userId: store.userId,
              action: "MODIFY_ORDER",
              orderId: result.id,
              details: { before, after: result }
            }
          });
        }
        return result;
      },
      async delete({ args, query }) {
        const store = auditContext.getStore();
        let before = null;
        if (store?.userId && args.where.id) {
          before = await basePrisma.order.findUnique({ where: { id: args.where.id as string } });
        }
        const result = await query(args);
        if (store?.userId && args.where.id) {
          await basePrisma.auditLog.create({
            data: {
              userId: store.userId,
              action: "MODIFY_ORDER",
              orderId: result.id,
              details: { before, after: null }
            }
          });
        }
        return result;
      }
    }
  }
});

const globalForPrisma = global as unknown as { prisma: typeof prismaWithAudit };

const prisma = globalForPrisma.prisma || prismaWithAudit;

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma as unknown as PrismaClient;
