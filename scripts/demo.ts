import { PrismaClient } from "@prisma/client";
import { nextAdaptation } from "../src/lib/adaptation/from-db";
const db = new PrismaClient();
try {
  const result = await nextAdaptation(db, "A-07", "COUNT");
  console.log(JSON.stringify(result, null, 2));
} finally {
  await db.$disconnect();
}
