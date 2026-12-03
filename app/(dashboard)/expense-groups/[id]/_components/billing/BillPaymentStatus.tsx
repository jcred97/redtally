"use client";

import { useActionState } from "react";
import type { Bill } from "../../_lib/billing/access";
import { setBillingStatus } from "../../_lib/billing/mutations";

export default function BillPaymentStatus({ expenseGroupId, billId, status }: {
  expenseGroupId: number;
  billId: number;
  status: Bill["status"];
}) {
  const paid = status === "PAID";
  const [result, submit, pending] = useActionState(
    setBillingStatus.bind(null, expenseGroupId, billId, paid ? "UNPAID" : "PAID"),
    null,
  );

  return (
    <form action={submit} aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span aria-live="polite" className={paid ? "text-sm font-medium text-green-300" : "text-sm text-gray-300"}>
          {paid ? "Paid" : "Unpaid"}
        </span>
        <button
          type="submit"
          disabled={pending}
          className="min-h-10 rounded-lg bg-red-500 px-4 text-sm font-medium text-white transition-colors enabled:hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Saving…" : paid ? "Mark as unpaid" : "Mark as paid"}
        </button>
      </div>
      {!pending && result && "error" in result && <p role="alert" className="mt-1 text-sm text-red-300">{result.error}</p>}
    </form>
  );
}
