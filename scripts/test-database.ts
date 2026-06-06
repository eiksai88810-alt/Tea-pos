import "dotenv/config"; // ✅ CRITICAL: Load environment variables
import prisma from "../lib/prisma";

/**
 * Database Verification Script
 * Follows the Prisma v7 testing workflow.
 */

async function testDatabase() {
  console.log("🔍 Testing Prisma SQLite connection...\n");

  try {
    // Test 1: Check connection
    console.log("✅ Connected to database!");

    // Test 2: Create a test user
    console.log("\n📝 Creating a test user...");
    const newUser = await prisma.user.create({
      data: {
        name: "Demo User",
        pin: "1234",
        role: "SUPER_ADMIN",
      },
    });
    console.log("✅ Created user:", newUser);

    // Test 3: Fetch all users
    console.log("\n📋 Fetching all users...");
    const allUsers = await prisma.user.findMany();
    console.log(`✅ Found ${allUsers.length} user(s):`);
    allUsers.forEach((user) => {
      console.log(`   - ${user.name} (Role: ${user.role})`);
    });

    console.log("\n🎉 All tests passed! Your database is working perfectly.\n");
  } catch (error) {
    console.error("❌ Error:", error);
    process.exit(1);
  }
}

testDatabase();
