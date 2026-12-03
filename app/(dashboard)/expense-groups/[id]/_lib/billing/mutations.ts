"use server";

import { revalidatePath } from "next/cache";
import { requireUserId } from "@/app/lib/auth/session";
import type { BillingStatus } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { createBillingAccess } from "./access";

const access = createBillingAccess(prisma, requireUserId);

export async function setBillingStatus(
  expenseGroupId: number, billingId: number, status: BillingStatus,
): Promise<{ success: true } | { error: string }> {
  try {
    await access.setStatus(expenseGroupId, billingId, status);
  } catch (error) {
    if (error instanceof TypeError) return { error: error.message };
    throw error;
  }

  revalidatePath("/expense-groups/[id]/[[...tab]]", "page");
  return { success: true };
}
