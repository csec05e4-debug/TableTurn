import { PrismaClient } from "@prisma/client";

// Single shared PrismaClient across the entire process to avoid multiplied connection pools (P2028).
export const db = new PrismaClient();
export const txOptions = { maxWait: 10_000, timeout: 15_000 };
