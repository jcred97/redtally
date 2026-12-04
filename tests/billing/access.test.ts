import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createExpenseAccess } from "../../app/(dashboard)/_lib/expenses/access";
import { createExpenseGroupAccess } from "../../app/(dashboard)/_lib/expense-groups/access";
import { createBillingAccess } from "../../app/(dashboard)/expense-groups/[id]/_lib/billing/access";
import { createTestDatabase } from "../helpers/database";

function day(date: Date) {
  return date.toISOString().slice(0, 10);
}

test("billing reads isolate groups, sort populated bills by due date across cycles, and total shared bills exactly", async (context) => {
  const { client, close } = await createTestDatabase();
  context.after(close);
  await client.user.createMany({ data: [
    { id: "owner", name: "Owner", email: "owner@example.test" },
    { id: "other", name: "Other", email: "other@example.test" },
  ] });
  const group = await client.expenseGroup.create({
    data: { name: "Household", userId: "owner", categories: { create: { name: "Shopping" } } },
    include: { categories: true },
  });
  const foreign = await client.expenseGroup.create({ data: { name: "Private", userId: "other" } });
  const billing = createBillingAccess(client, async () => "owner");
  const otherBilling = createBillingAccess(client, async () => "other");
  assert.deepEqual(await billing.get(group.id), []);
  assert.equal(await billing.get(foreign.id), null);
  assert.equal(await billing.get(2_147_483_647), null);

  await client.payLaterProviderAssignment.create({ data: {
    expenseGroupId: group.id, userId: "owner", providerKey: "shopee", active: true, productEnabled: true,
  } });
  const expenseAccess = createExpenseAccess(client, async () => "owner");
  const purchase = {
    date: "2026-06-26", paymentMethod: "PAY_LATER", payLaterProviderKey: "shopee", spayLaterMonths: "3",
  };
  const save = (input: typeof purchase & { title: string; amount: string; spayLaterDueDay: string }) =>
    expenseAccess.create(group.id, group.categories[0].id, input, randomUUID());

  await save({ ...purchase, title: "15th-cycle purchase", amount: "6.00", spayLaterDueDay: "15" });
  await save({ ...purchase, title: "Later bill", amount: "20.00", date: "2026-10-26", spayLaterDueDay: "5", spayLaterMonths: "1" });
  const threeInstallmentInput = { ...purchase, title: "Three installments", amount: "1000.00", spayLaterDueDay: "5" };
  const threeInstallmentPurchase = await save(threeInstallmentInput);
  await save({ ...purchase, title: "Single payment", amount: "21474836.47", spayLaterDueDay: "5", spayLaterMonths: "1" });

  const unscheduled = {
    expenseGroupId: group.id, categoryId: group.categories[0].id, amountCentavos: 1200,
    date: new Date("2026-06-26"), paymentMethod: "PAY_LATER" as const,
  };
  await client.expense.createMany({ data: [
    { ...unscheduled, title: "Unscheduled SPayLater", payLaterProviderKey: "shopee" },
    { ...unscheduled, title: "Other provider", payLaterProviderKey: "lazada" },
    { ...unscheduled, title: "No recorded provider" },
  ] });
  assert.deepEqual((await billing.getUnscheduledPurchases(group.id)).map(({ title }) => title), ["Unscheduled SPayLater"]);
  assert.deepEqual(await otherBilling.getUnscheduledPurchases(group.id), []);

  const emptyBill = await client.billing.create({ data: {
    expenseGroupId: group.id, dueDay: 5, periodStart: new Date("2026-11-25"), periodEnd: new Date("2026-12-24"),
    statementDate: new Date("2026-12-25"), dueDate: new Date("2027-01-05"),
  } });
  assert.equal(await otherBilling.get(group.id), null);
  assert.deepEqual(await otherBilling.get(foreign.id), []);

  const bills = await billing.get(group.id);
  assert.ok(bills);
  assert.deepEqual(bills.map(({ dueDate, totalCentavos }) => [day(dueDate), totalCentavos]), [
    ["2026-07-15", BigInt(200)],
    ["2026-08-05", BigInt(2_147_516_981)],
    ["2026-08-15", BigInt(200)],
    ["2026-09-05", BigInt(33_333)],
    ["2026-09-15", BigInt(200)],
    ["2026-10-05", BigInt(33_333)],
    ["2026-12-05", BigInt(2_000)],
  ]);
  assert.ok(bills.every(({ id }) => id !== emptyBill.id));

  const firstBill = bills[1];
  assert.equal(day(firstBill.periodStart), "2026-06-25");
  assert.equal(day(firstBill.periodEnd), "2026-07-24");
  assert.equal(firstBill.installments.length, 2);
  const lines = firstBill.installments.map(({ installmentNumber, amountCentavos, expense: { title, spayLaterMonths } }) => ({
    installmentNumber, amountCentavos, title, spayLaterMonths,
  }));
  assert.deepEqual(lines.sort((first, second) => first.amountCentavos - second.amountCentavos), [
    { installmentNumber: 1, amountCentavos: 33_334, title: "Three installments", spayLaterMonths: 3 },
    { installmentNumber: 1, amountCentavos: 2_147_483_647, title: "Single payment", spayLaterMonths: 1 },
  ]);

  assert.ok(bills.every(({ status }) => status === "UNPAID"));
  await assert.rejects(otherBilling.setStatus(group.id, firstBill.id, "PAID"), /unavailable/);
  await assert.rejects(billing.setStatus(foreign.id, firstBill.id, "PAID"), /unavailable/);
  await assert.rejects(billing.setStatus(group.id, NaN, "PAID"), /valid bill/);
  await assert.rejects(billing.setStatus(group.id, firstBill.id, "unknown" as "PAID"), /valid payment status/);
  await billing.setStatus(group.id, firstBill.id, "PAID");
  await billing.setStatus(group.id, firstBill.id, "PAID");
  await expenseAccess.update(group.id, threeInstallmentPurchase.id, group.categories[0].id, {
    ...threeInstallmentInput, spayLaterCompletedOn: "2026-06-27",
  }, threeInstallmentPurchase.updatedAt.toISOString());
  const regenerated = await billing.get(group.id);
  assert.deepEqual(regenerated?.filter(({ status }) => status === "PAID").map(({ id }) => id), [firstBill.id]);
  await context.test("duplicating a group preserves installment terms and independently payable bills", async () => {
    const groups = createExpenseGroupAccess(client, async () => "owner");
    const copy = await groups.duplicate(group.id);
    const snapshot = (expenseGroupId: number) => client.billing.findMany({
      where: { expenseGroupId },
      orderBy: [{ dueDate: "asc" }, { dueDay: "asc" }],
      select: {
        dueDay: true, periodStart: true, periodEnd: true, statementDate: true, dueDate: true, status: true,
        installments: {
          orderBy: { expense: { title: "asc" } },
          select: {
            installmentNumber: true, amountCentavos: true,
            expense: { select: { title: true, spayLaterDueDay: true, spayLaterMonths: true, spayLaterCompletedOn: true } },
          },
        },
      },
    });
    const original = await snapshot(group.id);
    assert.deepEqual(await snapshot(copy.id), original);
    const copiedBills = await billing.get(copy.id);
    const unpaid = copiedBills?.find((bill) => bill.status === "UNPAID");
    assert.ok(unpaid);
    await billing.setStatus(copy.id, unpaid.id, "PAID");
    assert.equal((await billing.get(copy.id))?.find((bill) => bill.id === unpaid.id)?.status, "PAID");
    assert.deepEqual(await snapshot(group.id), original);
  });
  await billing.setStatus(group.id, firstBill.id, "UNPAID");
  assert.ok((await billing.get(group.id))?.every(({ status }) => status === "UNPAID"));
});
