import Link from "next/link";
import type { ReactNode } from "react";
import { formatExpenseDate, getManilaToday, parseExpenseDate } from "@/app/lib/expenses/date";
import { formatPesoAmount } from "@/app/lib/expenses/money";
import { getPayLaterProviderName } from "@/app/lib/pay-later/providers";
import type { Bill } from "../../_lib/billing/access";
import { expenseHistoryEntryHref } from "../../_lib/navigation";
import BillTableRow from "./BillTableRow";
import BillPaymentStatus from "./BillPaymentStatus";

function BillingDate({ date }: { date: Date }) {
  return <time dateTime={date.toISOString().slice(0, 10)}>{formatExpenseDate(date)}</time>;
}

function BillingPeriod({ bill, showLabel = false }: { bill: Bill; showLabel?: boolean }) {
  const isSPayLater = bill.installments.length > 0 && bill.installments.every(({ expense }) => expense.payLaterProviderKey === "shopee");
  const provider = isSPayLater ? getPayLaterProviderName("shopee") : "";
  let label = provider;
  if (showLabel) label = provider ? `${provider} billing period` : "Billing period";
  return (
    <>
      {label && `${label} · `}
      <BillingDate date={bill.periodStart} /> to <BillingDate date={bill.periodEnd} />
    </>
  );
}

function BillCard({ bill, open, expenseGroupId, children }: { bill: Bill; open: boolean; expenseGroupId: number; children: ReactNode }) {
  const { id, dueDate, totalCentavos, installments } = bill;

  return (
    <article aria-labelledby={`bill-due-${id}`} className="rounded-xl border border-gray-800 bg-gray-900">
      <header className="p-4 pb-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h4 id={`bill-due-${id}`} className="text-base font-semibold">
            Due <BillingDate date={dueDate} />
          </h4>
          <p className="font-semibold tabular-nums">
            <span className="mr-1 text-sm font-normal text-gray-400">Estimated</span>{" "}
            <span>{formatPesoAmount(totalCentavos)}</span>
          </p>
        </div>
        <p className="mt-1 text-sm text-gray-400">
          <BillingPeriod bill={bill} showLabel />
        </p>
        <div className="mt-3">
          <BillPaymentStatus expenseGroupId={expenseGroupId} billId={bill.id} status={bill.status} />
        </div>
      </header>
      <details open={open} className="group">
        <summary className="mx-4 mb-1 w-fit cursor-pointer rounded-sm py-2 text-sm font-medium text-gray-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400">
          <span className="group-open:hidden">Show installments ({installments.length})</span>
          <span className="hidden group-open:inline">Hide installments ({installments.length})</span>
        </summary>
        {children}
      </details>
    </article>
  );
}

function Installments({ installments, expenseGroupPublicId }: { installments: Bill["installments"]; expenseGroupPublicId: string }) {
  return (
    <ul role="list" className="divide-y divide-gray-800 border-t border-gray-800">
      {installments.map(({ id, installmentNumber, amountCentavos, expense }) => (
        <li key={id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
          <div className="min-w-0">
            <Link
              href={expenseHistoryEntryHref(expenseGroupPublicId, expense.id)}
              prefetch={false}
              className="wrap-anywhere rounded-sm font-medium text-red-400 underline underline-offset-2 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
            >
              {expense.title}
            </Link>
            <p className="mt-0.5 text-gray-400">
              Installment {installmentNumber}{expense.spayLaterMonths !== null && ` of ${expense.spayLaterMonths}`}
            </p>
          </div>
          <p className="font-semibold tabular-nums">{formatPesoAmount(amountCentavos)}</p>
        </li>
      ))}
    </ul>
  );
}

function BillSchedule({ bills, headingId, openFirst = false, expenseGroupId, expenseGroupPublicId }: {
  bills: Bill[];
  headingId: string;
  openFirst?: boolean;
  expenseGroupId: number;
  expenseGroupPublicId: string;
}) {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {bills.map((bill, index) => (
          <BillCard key={bill.id} bill={bill} open={openFirst && index === 0} expenseGroupId={expenseGroupId}>
            <Installments installments={bill.installments} expenseGroupPublicId={expenseGroupPublicId} />
          </BillCard>
        ))}
      </div>
      <div className="hidden overflow-hidden rounded-xl border border-gray-800 md:block">
        <table aria-labelledby={headingId} className="w-full text-left text-sm">
          <thead className="text-gray-400">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Due date</th>
              <th scope="col" className="px-4 py-3 font-medium">Billing period</th>
              <th scope="col" className="px-4 py-3 font-medium">Installments</th>
              <th scope="col" className="px-4 py-3 font-medium">Payment status</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Estimated total</th>
            </tr>
          </thead>
          {bills.map((bill, index) => (
            <BillTableRow key={bill.id} id={bill.id} initiallyOpen={openFirst && index === 0}
              dueDate={<BillingDate date={bill.dueDate} />}
              period={<BillingPeriod bill={bill} />}
              paymentStatus={<BillPaymentStatus expenseGroupId={expenseGroupId} billId={bill.id} status={bill.status} />}
              total={formatPesoAmount(bill.totalCentavos)} count={bill.installments.length}>
              <Installments installments={bill.installments} expenseGroupPublicId={expenseGroupPublicId} />
            </BillTableRow>
          ))}
        </table>
      </div>
    </>
  );
}

export default function BillingTab({ bills, expenseGroupId, expenseGroupPublicId, emptyState }: {
  bills: Bill[];
  expenseGroupId: number;
  expenseGroupPublicId: string;
  emptyState: ReactNode;
}) {
  const today = parseExpenseDate(getManilaToday());
  const upcoming = bills.filter((bill) => bill.dueDate >= today);
  const past = bills.filter((bill) => bill.dueDate < today).reverse();

  return (
    <section aria-labelledby="billing-title">
      <h2 id="billing-title" tabIndex={-1} className="mb-4 text-lg font-semibold">Billing</h2>
      {bills.length === 0 ? (
        emptyState
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-gray-400">Purchase amount only, before interest and fees.</p>
          <section aria-labelledby="upcoming-bills">
            <h3 id="upcoming-bills" className="mb-3 text-base font-semibold">Upcoming bills</h3>
            {upcoming.length > 0 ? (
              <BillSchedule bills={upcoming} headingId="upcoming-bills" openFirst expenseGroupId={expenseGroupId} expenseGroupPublicId={expenseGroupPublicId} />
            ) : (
              <p className="text-sm text-gray-300">No upcoming bills.</p>
            )}
          </section>
          {past.length > 0 && (
            <section aria-labelledby="past-bills">
              <h3 id="past-bills" className="mb-3 text-base font-semibold">Past scheduled bills</h3>
              <BillSchedule bills={past} headingId="past-bills" expenseGroupId={expenseGroupId} expenseGroupPublicId={expenseGroupPublicId} />
            </section>
          )}
        </div>
      )}
    </section>
  );
}
