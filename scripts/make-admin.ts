import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";


config({ path: ".env", quiet: true });

async function main() {
  const email = process.argv[2]?.toLowerCase();
  if (!email) throw new Error("Provide an email address");
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }),
  });
  await db.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { email }, data: { role: "ADMIN" } });
    await tx.auditLog.create({
      data: { action: "ROLE_CHANGED", entity: "User", entityId: user.id, metadata: { role: "ADMIN" } },
    });
  });
  await db.$disconnect();
  console.log(`${email} is now an admin`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});