import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import useAuth from "../../hooks/useAuth";
import SearchableSelect from "../../components/SearchableSelect";
import { toast } from "react-toastify";
import {
  MagnifyingGlassIcon,
  ArrowDownTrayIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FunnelIcon,
  CheckCircleIcon,
  ClockIcon,
} from "@heroicons/react/24/outline";

const getMonthRange = (offsetMonths = 0) => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + offsetMonths;
  const start = new Date(Date.UTC(year, month, 1));
  const end =
    offsetMonths === 0
      ? new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
      : new Date(Date.UTC(year, month + 1, 0));
  return {
    startDate: start.toISOString().split("T")[0],
    endDate: end.toISOString().split("T")[0],
  };
};

export default function MaturedReceivedReport() {
  const axios = useAxiosPrivate();
  const { auth } = useAuth();
  const currentAdminId = auth?.userId || auth?.user?._id || auth?._id || "";

  const initialRange = getMonthRange(0);
  const [viewMode, setViewMode] = useState("names");
  const [selectedAdminId, setSelectedAdminId] = useState("all");
  const [selectedClientId, setSelectedClientId] = useState("all");
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [isExporting, setIsExporting] = useState(false);

  const { data: adminsData } = useQuery({
    queryKey: ["payout-admins"],
    queryFn: () => axios.get("/batch-payouts/admins"),
  });
  const admins = adminsData?.data?.data || [];

  const { data: clientsData, isLoading: isLoadingClients } = useQuery({
    queryKey: ["payout-clients", selectedAdminId],
    queryFn: () => axios.get(`/batch-payouts/clients/${selectedAdminId}`),
  });
  const clients = clientsData?.data?.data || [];

  const buildParams = (overrides = {}) => {
    const params = new URLSearchParams();
    params.set("view", overrides.view ?? viewMode);
    params.set("adminId", overrides.adminId ?? selectedAdminId);
    params.set("clientId", overrides.clientId ?? selectedClientId);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (search.trim()) params.set("search", search.trim());
    if (overrides.includeStatus) {
      params.set("paymentStatus", overrides.paymentStatus ?? paymentStatus);
    }
    if (overrides.page !== undefined) params.set("page", String(overrides.page));
    if (overrides.limit !== undefined) params.set("limit", String(overrides.limit));
    return params.toString();
  };

  // API 1: Totals
  const { data: totalsRes, isLoading: isLoadingTotals } = useQuery({
    queryKey: [
      "matured-received-totals",
      viewMode,
      selectedAdminId,
      selectedClientId,
      startDate,
      endDate,
      search,
    ],
    queryFn: () => axios.get(`/reports/matured-received/totals?${buildParams()}`),
  });

  const totals = totalsRes?.data?.data || {
    matured: { count: 0, totalAmount: 0 },
    received: { count: 0, totalAmount: 0 },
  };

  // API 2: Paginated Records
  const {
    data: recordsRes,
    isLoading: isLoadingRecords,
    isFetching: isFetchingRecords,
  } = useQuery({
    queryKey: [
      "matured-received-records",
      viewMode,
      selectedAdminId,
      selectedClientId,
      startDate,
      endDate,
      paymentStatus,
      search,
      page,
      limit,
    ],
    queryFn: () =>
      axios.get(
        `/reports/matured-received/records?${buildParams({
          includeStatus: true,
          page,
          limit,
        })}`
      ),
    keepPreviousData: true,
  });

  const recordsData = recordsRes?.data?.data || {};
  const records = recordsData.records || [];
  const total = recordsData.total || 0;
  const totalPages = recordsData.pages || 1;

  const handleAdminChange = (adminId) => {
    setSelectedAdminId(adminId);
    setSelectedClientId("all");
    setPage(1);
  };

  const applyPreset = (preset) => {
    if (preset === "this_month") {
      const r = getMonthRange(0);
      setStartDate(r.startDate);
      setEndDate(r.endDate);
    } else if (preset === "last_month") {
      const r = getMonthRange(-1);
      setStartDate(r.startDate);
      setEndDate(r.endDate);
    } else if (preset === "today") {
      const today = new Date().toISOString().split("T")[0];
      setStartDate(today);
      setEndDate(today);
    }
    setPage(1);
  };

  const formatDate = (val) => {
    if (!val) return "—";
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatClientName = (client) => {
    if (!client) return "Unallocated";
    const full = `${client.profile?.firstName || ""} ${client.profile?.lastName || ""}`.trim();
    return full || client.email || "Unknown";
  };

  const handleExportCSV = async () => {
    try {
      setIsExporting(true);
      const res = await axios.get(
        `/reports/matured-received/records?${buildParams({
          view: viewMode,
          includeStatus: true,
          limit: "all",
        })}`
      );
      const allRecords = res?.data?.data?.records || [];
      if (allRecords.length === 0) {
        toast.info(
          `No ${viewMode === "names" ? "payout names" : "records"} available to export for this selection.`
        );
        return;
      }

      const escapeCSV = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
      const headers = [
        "Payment Received Date",
        "Maturity Date",
        "Client",
        "Subaccount",
        "Payout Name",
        "Account Number",
        "Routing Number",
        "Amount (USD)",
        "Status",
        viewMode === "names" ? "Payments Count" : "Source File",
      ];

      const lines = [
        headers.map(escapeCSV).join(","),
        ...allRecords.map((rec) =>
          [
            formatDate(rec.paymentReceivedDate),
            formatDate(rec.maturityDate),
            formatClientName(rec.allocatedTo),
            rec.claimedForSubaccount?.username || rec.claimedForSubaccount?.name || "—",
            rec.name || "",
            rec.accountNumber || "",
            rec.routingNumber || "",
            (rec.amount || 0).toFixed(2),
            rec.paymentStatus || "",
            viewMode === "names"
              ? rec.unpaidRecordCount || 1
              : rec.uploadFileName || "Manual",
          ]
            .map(escapeCSV)
            .join(",")
        ),
      ];

      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `matured_received_${viewMode}_${startDate}_to_${endDate}.csv`
      );
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to export CSV");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Matured &amp; Received</h1>
          <p className="mt-1 text-sm text-gray-600">
            {viewMode === "names"
              ? "Showing accumulated payout names (1 row per name — matches Process Payouts)."
              : "Showing individual payment upload records (multiple rows per name if paid multiple times)."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switcher */}
          <div className="inline-flex rounded-lg border border-gray-300 bg-gray-100 p-0.5">
            <button
              type="button"
              onClick={() => {
                setViewMode("names");
                setPage(1);
              }}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === "names"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Payout Names
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode("records");
                setPage(1);
              }}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === "records"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Payment Records
            </button>
          </div>
          {currentAdminId && (
            <button
              type="button"
              onClick={() =>
                handleAdminChange(selectedAdminId === currentAdminId ? "all" : currentAdminId)
              }
              className={`px-3 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                selectedAdminId === currentAdminId
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
              }`}
            >
              {selectedAdminId === currentAdminId ? "Showing My Clients" : "My Clients"}
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <ArrowDownTrayIcon className="h-4 w-4" />
            <span>{isExporting ? "Exporting..." : "Export CSV"}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-5 rounded-xl shadow-xs border border-gray-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
            <FunnelIcon className="h-4 w-4 text-gray-500" />
            <span>Filters</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset("today")}
              className="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => applyPreset("this_month")}
              className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => applyPreset("last_month")}
              className="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md cursor-pointer"
            >
              Last Month
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {/* Admin Filter */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Admin (Added Client)
            </label>
            <select
              value={selectedAdminId}
              onChange={(e) => handleAdminChange(e.target.value)}
              className="block w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Admins</option>
              {admins.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.firstName} {a.lastName} ({a.email})
                </option>
              ))}
            </select>
          </div>

          {/* Client Filter */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Client</label>
            <SearchableSelect
              value={selectedClientId}
              disabled={isLoadingClients}
              searchPlaceholder="Search client name or email..."
              placeholder={isLoadingClients ? "Loading..." : `All Clients (${clients.length})`}
              onChange={(val) => {
                setSelectedClientId(val);
                setPage(1);
              }}
              options={[
                {
                  value: "all",
                  label: isLoadingClients ? "Loading..." : `All Clients (${clients.length})`,
                },
                ...clients.map((c) => ({
                  value: c._id,
                  label: c.profile?.firstName
                    ? `${c.profile.firstName} ${c.profile.lastName || ""}`.trim()
                    : c.email,
                  sublabel: c.profile?.firstName ? c.email : undefined,
                })),
              ]}
            />
          </div>

          {/* From Date */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="block w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* To Date */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="block w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
            <select
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
              className="block w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All (Matured &amp; Received)</option>
              <option value="matured">Matured</option>
              <option value="received">Received</option>
            </select>
          </div>

          {/* Search */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Search</label>
            <div className="relative">
              <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Name / Account..."
                className="block w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Totals Summary Cards (from /totals API, shown based on selected Status) */}
      <div
        className={`grid grid-cols-1 ${
          paymentStatus === "all" ? "md:grid-cols-2" : ""
        } gap-4`}
      >
        {(paymentStatus === "all" || paymentStatus === "matured") && (
          <div className="bg-white p-5 rounded-xl border border-green-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-green-700 uppercase tracking-wide">
                Total Matured
              </p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {isLoadingTotals
                  ? "..."
                  : `$${(totals.matured?.totalAmount || 0).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {isLoadingTotals
                  ? "..."
                  : viewMode === "names"
                  ? `${totals.matured?.count || 0} ${
                      (totals.matured?.count || 0) === 1 ? "name" : "names"
                    }`
                  : `${totals.matured?.count || 0} ${
                      (totals.matured?.count || 0) === 1 ? "payment record" : "payment records"
                    }`}
              </p>
            </div>
            <div className="p-3 bg-green-50 rounded-lg">
              <CheckCircleIcon className="h-6 w-6 text-green-600" />
            </div>
          </div>
        )}

        {(paymentStatus === "all" || paymentStatus === "received") && (
          <div className="bg-white p-5 rounded-xl border border-amber-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">
                Total Received (Pending Maturity)
              </p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {isLoadingTotals
                  ? "..."
                  : `$${(totals.received?.totalAmount || 0).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {isLoadingTotals
                  ? "..."
                  : viewMode === "names"
                  ? `${totals.received?.count || 0} ${
                      (totals.received?.count || 0) === 1 ? "name" : "names"
                    }`
                  : `${totals.received?.count || 0} ${
                      (totals.received?.count || 0) === 1 ? "payment record" : "payment records"
                    }`}
              </p>
            </div>
            <div className="p-3 bg-amber-50 rounded-lg">
              <ClockIcon className="h-6 w-6 text-amber-600" />
            </div>
          </div>
        )}
      </div>

      {/* Paginated Records Table (from /records API) */}
      <div className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  Received Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  Maturity Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  Client
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  Subaccount
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  Payout Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  Account / Routing
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">
                  Amount (USD)
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  {viewMode === "names" ? "Payments" : "Source"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {isLoadingRecords ? (
                <tr>
                  <td colSpan="9" className="p-8 text-center text-sm text-gray-500">
                    Loading {viewMode === "names" ? "payout names" : "payment records"}...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="9" className="p-8 text-center text-sm text-gray-500">
                    No matured or received {viewMode === "names" ? "payout names" : "records"} found for the selected filters.
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-700">
                      {formatDate(rec.paymentReceivedDate)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-700">
                      {formatDate(rec.maturityDate)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      <div className="font-medium">{formatClientName(rec.allocatedTo)}</div>
                      {rec.allocatedTo?.email && (
                        <div className="text-xs text-gray-400">{rec.allocatedTo.email}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600">
                      {rec.claimedForSubaccount?.username || rec.claimedForSubaccount?.name || "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                      {rec.name}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs font-mono text-gray-600">
                      <div>{rec.accountNumber || "—"}</div>
                      {rec.routingNumber && (
                        <div className="text-[11px] text-gray-400">RTN: {rec.routingNumber}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold text-gray-900">
                      ${(rec.amount || 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full font-medium capitalize ${
                          rec.paymentStatus === "matured"
                            ? "bg-green-100 text-green-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {rec.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-500">
                      {viewMode === "names" ? (
                        rec.unpaidRecordCount > 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full font-medium bg-blue-50 text-blue-700">
                            {rec.unpaidRecordCount}{" "}
                            {rec.unpaidRecordCount === 1 ? "payment" : "payments"}
                          </span>
                        ) : rec.lastPaymentSnapshot?.amount ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full font-medium bg-blue-50 text-blue-700">
                            1 payment
                          </span>
                        ) : (
                          "—"
                        )
                      ) : (
                        rec.uploadFileName || "Manual"
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6">
          <div className="text-xs text-gray-600">
            Showing page <span className="font-semibold">{page}</span> of{" "}
            <span className="font-semibold">{totalPages}</span> ({total}{" "}
            {viewMode === "names" ? "names" : "records"})
            {isFetchingRecords && <span className="ml-2 text-blue-600">Updating...</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
            >
              <ChevronLeftIcon className="h-4 w-4 mr-1" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
            >
              Next
              <ChevronRightIcon className="h-4 w-4 ml-1" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

