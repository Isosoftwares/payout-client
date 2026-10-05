import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import { toast } from "react-toastify";
import {
  BanknotesIcon,
  ArrowDownTrayIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  CheckCircleIcon,
  ArrowPathIcon,
  DocumentTextIcon,
} from "@heroicons/react/24/outline";

export default function ClientPaymentHistoryTab({ clientId, clientName }) {
  const axios = useAxiosPrivate();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [isExporting, setIsExporting] = useState(false);

  const {
    data: historyData,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["client-payment-history", clientId, page, limit, searchTerm, statusFilter],
    queryFn: () => {
      const searchParam = searchTerm.trim() ? `&search=${encodeURIComponent(searchTerm.trim())}` : "";
      const statusParam = statusFilter !== "all" ? `&status=${statusFilter}` : "";
      return axios.get(
        `/users/${clientId}/payment-history?page=${page}&limit=${limit}${searchParam}${statusParam}`
      );
    },
    keepPreviousData: true,
  });

  const report = historyData?.data?.data || {};
  const records = report.records || [];
  const total = report.total || 0;
  const totalPages = report.pages || 1;

  // Format date helper
  const formatDateDisplay = (dateVal) => {
    if (!dateVal) return "—";
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return d.toLocaleDateString("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // CSV Export handler
  const handleDownloadCSV = async () => {
    try {
      setIsExporting(true);
      const searchParam = searchTerm.trim() ? `&search=${encodeURIComponent(searchTerm.trim())}` : "";
      const statusParam = statusFilter !== "all" ? `&status=${statusFilter}` : "";
      const res = await axios.get(
        `/users/${clientId}/payment-history?all=true${searchParam}${statusParam}`
      );

      const allRecords = res?.data?.data?.records || [];
      if (allRecords.length === 0) {
        toast.info("No records available to export for this selection.");
        setIsExporting(false);
        return;
      }

      const headers = [
        "Payment Received Date",
        "Payout Name",
        "Account Number",
        "Routing Number",
        "Subaccount",
        "Amount (USD)",
        "Payment Status",
        "Maturity Date",
        "Is Reversed",
        "Source / File Name",
      ];

      const formatCell = (val) => {
        if (val === null || val === undefined) return "";
        const str = String(val).trim();
        return `="` + str.replace(/"/g, '""') + `"`;
      };

      const escapeCSV = (val) => {
        const str = String(val ?? "");
        return str.includes(",") || str.includes('"') || str.includes("\n")
          ? `"${str.replace(/"/g, '""')}"`
          : str;
      };

      const rows = allRecords.map((item) => {
        const recDate = formatDateDisplay(item.paymentReceivedDate);
        const matDate = formatDateDisplay(item.maturityDate);
        const sub = item.claimedForSubaccount?.username || "Self";
        const amt = typeof item.amount === "number" ? item.amount.toFixed(2) : String(item.amount || "0.00");
        const status = item.isReversed ? "reversed" : (item.paymentStatus || "received");

        return [
          escapeCSV(recDate),
          escapeCSV(item.name || item.payoutName?.name || ""),
          formatCell(item.accountNumber || item.payoutName?.accountNumber || ""),
          formatCell(item.routingNumber || item.payoutName?.routingNumber || ""),
          escapeCSV(sub),
          escapeCSV(amt),
          escapeCSV(status),
          escapeCSV(matDate),
          item.isReversed ? "YES" : "NO",
          escapeCSV(item.uploadFileName || ""),
        ].join(",");
      });

      const csvContent = [headers.join(","), ...rows].join("\n");
      const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.setAttribute("hidden", "");
      a.setAttribute("href", url);
      a.setAttribute("download", `client_${clientName || "ledger"}_payment_history.csv`);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success(`Exported ${allRecords.length} payment records successfully!`);
    } catch (error) {
      console.error("Export Error:", error);
      toast.error("Failed to export client payment ledger");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <BanknotesIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Financial Ledger & Payment History</h3>
            <p className="text-xs text-gray-500">
              Detailed itemized ledger of all payment transactions ever received by {clientName || "this client"}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-1.5 bg-blue-50 text-blue-800 rounded-lg text-xs font-bold border border-blue-200 shadow-xs">
            Total Records: <span className="font-mono text-sm">{total}</span>
          </div>
          <button
            onClick={handleDownloadCSV}
            disabled={isExporting || total === 0}
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
          >
            <ArrowDownTrayIcon className="w-3.5 h-3.5" />
            <span>{isExporting ? "Exporting..." : "Download Ledger CSV"}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search box */}
          <div className="relative min-w-[220px] max-w-sm flex-1">
            <input
              type="text"
              placeholder="Search by payout name, account, routing..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full pl-8 pr-7 py-2 text-xs rounded-xl border border-gray-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 bg-white"
            />
            <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-2.5 top-2.5 pointer-events-none" />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-gray-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 font-medium bg-white"
          >
            <option value="all">All Payment Statuses</option>
            <option value="received">Received (Unmatured)</option>
            <option value="matured">Matured (Ready for Payout)</option>
            <option value="paid">Paid Out</option>
            <option value="reversed">Reversed</option>
          </select>
        </div>

        {/* Limit selector & refresh */}
        <div className="flex items-center space-x-2">
          <span className="text-gray-500">Rows:</span>
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-gray-200 bg-white"
          >
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="100">100</option>
          </select>
          <button
            onClick={() => refetch()}
            className="p-1.5 text-gray-500 hover:text-blue-600 rounded-lg hover:bg-gray-100 transition-colors"
            title="Refresh"
          >
            <ArrowPathIcon className={`h-4 w-4 ${isFetching ? "animate-spin text-blue-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-xs">
            <thead className="bg-gray-50/80">
              <tr>
                <th className="px-4 py-3.5 text-left font-semibold text-gray-500 uppercase tracking-wider w-12">#</th>
                <th className="px-5 py-3.5 text-left font-semibold text-gray-500 uppercase tracking-wider">Payment Received Date</th>
                <th className="px-5 py-3.5 text-left font-semibold text-gray-500 uppercase tracking-wider">Payout Name</th>
                <th className="px-5 py-3.5 text-left font-semibold text-gray-500 uppercase tracking-wider">Account / Routing</th>
                <th className="px-5 py-3.5 text-left font-semibold text-gray-500 uppercase tracking-wider">Subaccount</th>
                <th className="px-5 py-3.5 text-left font-semibold text-gray-500 uppercase tracking-wider">Amount (USD)</th>
                <th className="px-5 py-3.5 text-left font-semibold text-gray-500 uppercase tracking-wider">Maturity Date</th>
                <th className="px-5 py-3.5 text-left font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-5 py-3.5 text-left font-semibold text-gray-500 uppercase tracking-wider">Source Upload</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan="9" className="px-6 py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
                      <p className="font-medium">Loading financial ledger...</p>
                    </div>
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="9" className="px-6 py-12 text-center text-gray-500 space-y-2">
                    <DocumentTextIcon className="w-10 h-10 text-gray-300 mx-auto" />
                    <p className="font-semibold text-gray-700">No payment transactions found</p>
                    <p className="text-xs text-gray-400">
                      No payment uploads or transactions have been recorded for this client yet.
                    </p>
                  </td>
                </tr>
              ) : (
                records.map((item, idx) => {
                  const rowNum = (page - 1) * limit + idx + 1;
                  const isRev = item.isReversed;
                  const status = isRev ? "reversed" : (item.paymentStatus || "received");

                  return (
                    <tr
                      key={item._id}
                      className={`hover:bg-gray-50/70 transition-colors ${
                        isRev ? "bg-red-50/30 text-gray-400" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5 font-mono text-gray-400">{rowNum}</td>
                      <td className="px-5 py-3.5 whitespace-nowrap font-medium text-gray-800">
                        {formatDateDisplay(item.paymentReceivedDate)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap font-bold text-gray-900">
                        {item.name || item.payoutName?.name}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-gray-600">
                        <div>Acct: {item.accountNumber || item.payoutName?.accountNumber || "—"}</div>
                        <div className="text-[11px] text-gray-400">Rout: {item.routingNumber || item.payoutName?.routingNumber || "—"}</div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {item.claimedForSubaccount?.username ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full font-medium bg-blue-50 text-blue-700 border border-blue-200">
                            {item.claimedForSubaccount.username}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full font-medium bg-gray-100 text-gray-700 border border-gray-200">
                            Self
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap font-bold font-mono text-sm text-gray-900">
                        <span className={isRev ? "line-through text-red-500" : "text-emerald-700 font-bold"}>
                          ${typeof item.amount === "number" ? item.amount.toFixed(2) : String(item.amount || "0.00")}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {item.maturityDate ? (
                          <span className="font-medium text-gray-700">
                            {formatDateDisplay(item.maturityDate)}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold text-[11px] ${
                            isRev
                              ? "bg-red-100 text-red-800 border border-red-200"
                              : status === "received"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : status === "matured"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-purple-50 text-purple-700 border border-purple-200"
                          }`}
                        >
                          {isRev
                            ? "Reversed"
                            : status.replace("_", " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-gray-500 text-[11px] truncate max-w-xs" title={item.uploadFileName}>
                        {item.uploadFileName || "Manual / Legacy"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-gray-100 px-6 py-3 bg-gray-50/60 text-xs">
            <span className="text-gray-600">
              Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total transactions)
            </span>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="inline-flex items-center space-x-1 px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeftIcon className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="inline-flex items-center space-x-1 px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <span>Next</span>
                <ChevronRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
