"use client";

import { useState, type ReactNode } from "react";

export default function BillTableRow({ id, dueDate, period, paymentStatus, total, count, initiallyOpen, children }: {
  id: number;
  dueDate: ReactNode;
  period: ReactNode;
  paymentStatus: ReactNode;
  total: string;
  count: number;
  initiallyOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const detailId = `bill-installments-${id}`;
  return (
    <tbody className="border-t border-gray-800">
      <tr className="bg-gray-900">
        <th scope="row" className="px-4 py-3 text-left font-semibold">{dueDate}</th>
        <td className="px-4 py-3 text-gray-300">{period}</td>
        <td className="px-4 py-2">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailId}
            onClick={() => setOpen(!open)}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-sm py-2 text-sm font-medium text-gray-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
          >
            <span aria-hidden="true" className="text-xs">{open ? "▼" : "▶"}</span>
            {open ? "Hide" : "Show"} installments ({count})
          </button>
        </td>
        <td className="px-4 py-2">{paymentStatus}</td>
        <td className="px-4 py-3 text-right font-semibold tabular-nums">{total}</td>
      </tr>
      <tr id={detailId} hidden={!open}>
        <td colSpan={5}>{children}</td>
      </tr>
    </tbody>
  );
}
