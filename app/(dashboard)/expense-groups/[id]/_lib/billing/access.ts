import type { BillingStatus, PrismaClient } from "@/generated/prisma/client";
import { editableExpenseSelect } from "../expenses/editable";

type BillingInstallment = {
  id: number;
  installmentNumber: number;
  amountCentavos: number;
  expense: { id: number; title: string; spayLaterMonths: number | null; payLaterProviderKey: string | null };
};

export type Bill = {
  id: number;
  periodStart: Date;
  status: BillingStatus;
  periodEnd: Date;
  dueDate: Date;
  totalCentavos: bigint;
  installments: BillingInstallment[];
};

function validId(id: number) {
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647;
}

export function createBillingAccess(db: PrismaClient, requireUserId: () => Promise<string>) {
  return {
    async setStatus(expenseGroupId: number, billingId: number, status: BillingStatus) {
      const userId = await requireUserId();
      if (!validId(expenseGroupId) || !validId(billingId)) throw new TypeError("Choose a valid bill.");
      if (status !== "UNPAID" && status !== "PAID") throw new TypeError("Choose a valid payment status.");

      const { count } = await db.billing.updateMany({
        where: { id: billingId, expenseGroupId, expenseGroup: { userId } },
        data: { status },
      });
      if (!count) throw new TypeError("This bill is unavailable.");
    },

    async getUnscheduledPurchases(expenseGroupId: number) {
      const userId = await requireUserId();
      return db.expense.findMany({
        where: {
          expenseGroupId,
          category: { expenseGroup: { userId } },
          paymentMethod: "PAY_LATER",
          payLaterProviderKey: "shopee",
          spayLaterDueDay: null,
        },
        select: editableExpenseSelect,
        orderBy: [{ date: "desc" }, { id: "desc" }],
      });
    },

    async get(expenseGroupId: number): Promise<Bill[] | null> {
      const userId = await requireUserId();
      if (!validId(expenseGroupId)) {
        return null;
      }

      const group = await db.expenseGroup.findUnique({
        where: { id: expenseGroupId, userId },
        select: {
          billings: {
            where: { installments: { some: {} } },
            orderBy: [{ dueDate: "asc" }, { id: "asc" }],
            select: {
              id: true,
              status: true,
              periodStart: true,
              periodEnd: true,
              dueDate: true,
              installments: {
                orderBy: { id: "asc" },
                select: {
                  id: true,
                  installmentNumber: true,
                  amountCentavos: true,
                  expense: { select: { id: true, title: true, spayLaterMonths: true, payLaterProviderKey: true } },
                },
              },
            },
          },
        },
      });
      if (!group) return null;

      return group.billings.map((bill) => ({
        ...bill,
        totalCentavos: bill.installments.reduce(
          (total, { amountCentavos }) => total + BigInt(amountCentavos),
          BigInt(0),
        ),
      }));
    },
  };
}
