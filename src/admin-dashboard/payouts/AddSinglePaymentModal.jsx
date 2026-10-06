import React, { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import { toast } from "react-toastify";
import {
  XMarkIcon,
  BanknotesIcon,
  CalendarDaysIcon,
  ClockIcon,
  UserIcon,
  MagnifyingGlassIcon,
  CheckCircleIcon,
  ArrowPathIcon,
  ShieldCheckIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";

export default function AddSinglePaymentModal({
  isOpen,
  onClose,
  preselectedPayoutName = null,
}) {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();

  const [selectedPayoutName, setSelectedPayoutName] = useState(
    preselectedPayoutName,
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });
  const [customMaturityDate, setCustomMaturityDate] = useState("");
  const [useCustomMaturity, setUseCustomMaturity] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [narration, setNarration] = useState("");

  // Fetch maturity settings for live maturity preview
  const { data: maturitySettingsData } = useQuery({
    queryKey: ["maturity-settings"],
    queryFn: () => axios.get("/payments/maturity-settings"),
    enabled: isOpen,
    staleTime: 5 * 60 * 1000,
  });

  const maturitySettingsMap = useMemo(() => {
    const list =
      maturitySettingsData?.data?.data || maturitySettingsData?.data || [];
    const map = {};
    if (Array.isArray(list)) {
      list.forEach((s) => {
        if (s.dayOfWeek !== undefined) {
          map[s.dayOfWeek] = s.offsetDays;
        }
      });
    }
    return map;
  }, [maturitySettingsData]);

  // Clients list in case payout name is unallocated ('available')
  const { data: clientsData } = useQuery({
    queryKey: ["admin-clients-dropdown"],
    queryFn: () => axios.get("/users?role=client&limit=1000"),
    enabled: isOpen,
    staleTime: 2 * 60 * 1000,
  });
  const clients = clientsData?.data?.data?.users || [];

  // Search payout names when no preselection or when searching
  const { data: searchResultsData, isLoading: isSearching } = useQuery({
    queryKey: ["payout-names-search-for-payment", searchTerm],
    queryFn: () =>
      axios.get(
        `/payout-names?search=${encodeURIComponent(searchTerm)}&limit=25`,
      ),
    enabled: isOpen && !selectedPayoutName,
    staleTime: 30 * 1000,
  });
  const searchResults = searchResultsData?.data?.data || [];

  // Initialize state when modal opens or preselected changes
  useEffect(() => {
    if (isOpen) {
      setSelectedPayoutName(preselectedPayoutName || null);
      setSearchTerm("");
      setAmount("");
      setPaymentDate(new Date().toISOString().split("T")[0]);
      setCustomMaturityDate("");
      setUseCustomMaturity(false);
      setSelectedClientId("");
      setNarration("");
    }
  }, [isOpen, preselectedPayoutName]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Calculate default maturity date based on payment date and settings
  const autoMaturityDate = useMemo(() => {
    if (!paymentDate) return "";
    try {
      const parts = paymentDate.split("-").map(Number);
      if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
        const d = new Date(
          Date.UTC(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0),
        );
        const dayOfWeek = d.getUTCDay();
        const offset =
          maturitySettingsMap[dayOfWeek] !== undefined
            ? maturitySettingsMap[dayOfWeek]
            : 2;
        d.setUTCDate(d.getUTCDate() + offset);
        return d.toISOString().split("T")[0];
      }
    } catch {
      // fallback
    }
    return "";
  }, [paymentDate, maturitySettingsMap]);

  // Final maturity date to show/submit
  const displayMaturityDate =
    useCustomMaturity && customMaturityDate
      ? customMaturityDate
      : autoMaturityDate;

  // Single payment mutation
  const { mutate: submitSinglePayment, isPending: isSubmitting } = useMutation({
    mutationFn: (payload) => axios.post("/payments/single", payload),
    onSuccess: (res) => {
      toast.success(res.data?.message || "Payment added successfully!");
      queryClient.invalidateQueries(["admin-payout-names"]);
      queryClient.invalidateQueries(["admin-clients"]);
      queryClient.invalidateQueries(["payout-names"]);
      queryClient.invalidateQueries(["user"]);
      queryClient.invalidateQueries(["client-payment-history"]);
      queryClient.invalidateQueries(["reports-daily"]);
      queryClient.invalidateQueries(["admin-payments-history"]);
      queryClient.invalidateQueries(["upload-histories"]);
      onClose();
    },
    onError: (err) => {
      console.error("Error adding single payment:", err);
      toast.error(err?.response?.data?.message || "Failed to add payment.");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!selectedPayoutName) {
      toast.warning("Please select a payout name.");
      return;
    }

    const numAmount = parseFloat(String(amount).replace(/,/g, "").trim());
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.warning("Please enter a valid payment amount greater than $0.");
      return;
    }

    if (!paymentDate) {
      toast.warning("Please select a payment received date.");
      return;
    }

    if (selectedPayoutName.status === "available" && !selectedClientId) {
      toast.warning(
        "This payout name is currently available. Please assign a client to receive this payment.",
      );
      return;
    }

    const payload = {
      payoutNameId: selectedPayoutName._id,
      amount: numAmount,
      paymentDate: paymentDate,
      maturityDate:
        useCustomMaturity && customMaturityDate
          ? customMaturityDate
          : autoMaturityDate,
      clientId:
        selectedPayoutName.status === "available"
          ? selectedClientId
          : undefined,
      narration: narration.trim() || undefined,
    };

    submitSinglePayment(payload);
  };

  const getClientDisplay = (item) => {
    if (!item) return "N/A";
    if (item.allocatedTo) {
      const email = item.allocatedTo.email || "";
      const name =
        item.allocatedTo.profile?.companyName ||
        [
          item.allocatedTo.profile?.firstName,
          item.allocatedTo.profile?.lastName,
        ]
          .filter(Boolean)
          .join(" ") ||
        email;
      const subLabel = item.claimedForSubaccount?.username
        ? ` (Broker: ${item.claimedForSubaccount.username})`
        : "";
      return `${name} [${email}]${subLabel}`;
    }
    return null;
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 transition-all animate-in fade-in duration-150"
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-gray-200/90 w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh] transition-all">
        {/* Modal Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-gray-100 bg-white">
          <div className="flex items-center space-x-3">
            <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shadow-xs">
              <BanknotesIcon className="w-6 h-6" />
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-gray-900 leading-tight">
                  Add Single Payment
                </h2>
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
                  Manual Entry
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Credit a single payment directly to a payout name without
                uploading a CSV file.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-2 rounded-xl transition-colors cursor-pointer"
            title="Close (Esc)"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-gray-50/50"
        >
          {/* Payout Name Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
              Payout Name <span className="text-red-500">*</span>
            </label>

            {selectedPayoutName ? (
              /* Selected Card */
              <div className="bg-white rounded-2xl p-4 border border-blue-200 shadow-2xs space-y-3 relative">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-bold text-gray-900">
                        {selectedPayoutName.name}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                          selectedPayoutName.status === "claimed"
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : selectedPayoutName.status === "allocated"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                        }`}
                      >
                        {selectedPayoutName.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-gray-500">
                      <span className="font-mono bg-gray-50 px-2 py-0.5 rounded border border-gray-200">
                        Acct:{" "}
                        <strong>{selectedPayoutName.accountNumber}</strong>
                      </span>
                      <span className="font-mono bg-gray-50 px-2 py-0.5 rounded border border-gray-200">
                        Routing:{" "}
                        <strong>{selectedPayoutName.routingNumber}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] uppercase font-semibold text-gray-400">
                      Current Balance
                    </div>
                    <div className="text-sm font-mono font-bold text-gray-900 mt-0.5">
                      ${Number(selectedPayoutName.amount || 0).toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Client attribution display */}
                {selectedPayoutName.status === "claimed" && (
                  <div className="flex items-center space-x-2 text-xs text-blue-700 bg-blue-50/80 p-2.5 rounded-xl border border-blue-100">
                    <UserIcon className="w-4 h-4 flex-shrink-0" />
                    <span>
                      Claimed by:{" "}
                      <strong className="font-semibold">
                        {getClientDisplay(selectedPayoutName) ||
                          "Assigned Client"}
                      </strong>
                    </span>
                  </div>
                )}

                {selectedPayoutName.status === "allocated" && (
                  <div className="flex items-center space-x-2 text-xs text-amber-800 bg-amber-50/80 p-2.5 rounded-xl border border-amber-200">
                    <InformationCircleIcon className="w-4 h-4 flex-shrink-0" />
                    <span>
                      Allocated to:{" "}
                      <strong className="font-semibold">
                        {getClientDisplay(selectedPayoutName) ||
                          "Assigned Client"}
                      </strong>{" "}
                      (Will automatically become <strong>Claimed</strong> upon
                      adding payment)
                    </span>
                  </div>
                )}

                {/* Allow clearing selection if not locked by preselected prop */}
                {!preselectedPayoutName && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPayoutName(null);
                      setSearchTerm("");
                    }}
                    className="text-xs text-gray-500 hover:text-red-600 underline font-medium cursor-pointer"
                  >
                    Change Payout Name
                  </button>
                )}
              </div>
            ) : (
              /* Search Box when no payout name is selected */
              <div className="space-y-2">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                    <MagnifyingGlassIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search by name, account number, or routing..."
                    className="w-full text-xs text-gray-900 pl-10 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    autoFocus
                  />
                </div>

                {/* Search Results Dropdown List */}
                <div className="max-h-52 overflow-y-auto bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">
                  {isSearching ? (
                    <div className="py-6 text-center text-xs text-gray-400 flex items-center justify-center space-x-2">
                      <ArrowPathIcon className="w-4 h-4 animate-spin text-blue-600" />
                      <span>Searching payout names...</span>
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="py-6 text-center text-xs text-gray-400">
                      {searchTerm
                        ? "No matching payout names found."
                        : "Type to search for a payout name."}
                    </div>
                  ) : (
                    searchResults.map((item) => (
                      <button
                        key={item._id}
                        type="button"
                        onClick={() => setSelectedPayoutName(item)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50/60 flex items-center justify-between text-xs transition-colors cursor-pointer group"
                      >
                        <div>
                          <div className="font-bold text-gray-900 group-hover:text-blue-800">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-gray-500 font-mono space-x-2">
                            <span>Acct: {item.accountNumber}</span>
                            <span>•</span>
                            <span>Routing: {item.routingNumber}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase border ${
                              item.status === "claimed"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : item.status === "allocated"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-blue-50 text-blue-700 border-blue-200"
                            }`}
                          >
                            {item.status}
                          </span>
                          <div className="text-[11px] font-mono text-gray-500 mt-0.5">
                            ${Number(item.amount || 0).toFixed(2)}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* If the chosen name is available, prompt admin to pick which client receives it */}
          {selectedPayoutName && selectedPayoutName.status === "available" && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2">
              <div className="flex items-center space-x-2 text-xs font-bold text-amber-900">
                <InformationCircleIcon className="w-4 h-4 text-amber-600" />
                <span>Assign Client for this Payment</span>
              </div>
              <p className="text-xs text-amber-700">
                This payout name is currently in the unallocated pool. Select
                the client who owns this incoming payment:
              </p>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                required
                className="w-full text-xs bg-white text-gray-900 px-3 py-2 border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs font-medium"
              >
                <option value="">-- Select Client --</option>
                {clients.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.profile?.companyName
                      ? `${c.profile.companyName} (${c.email})`
                      : c.profile?.firstName
                        ? `${c.profile.firstName} ${c.profile.lastName || ""} (${c.email})`
                        : c.email}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Amount and Payment Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Amount */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                Payment Amount ($) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 font-bold text-sm">
                  $
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  required
                  className="w-full text-sm font-mono font-bold text-gray-900 pl-8 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                />
              </div>
              {amount && !isNaN(Number(amount)) && Number(amount) > 0 && (
                <div className="text-[11px] text-blue-600 font-medium">
                  Applying:{" "}
                  <strong>
                    $
                    {Number(amount).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </strong>
                </div>
              )}
            </div>

            {/* Payment Received Date */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center space-x-1">
                <CalendarDaysIcon className="w-4 h-4 text-blue-600" />
                <span>
                  Payment Received Date <span className="text-red-500">*</span>
                </span>
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
                className="w-full text-xs font-medium text-gray-900 px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs font-mono"
              />
            </div>
          </div>

          {/* Maturity Date Card / Override */}
          <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <ClockIcon className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-gray-800">
                  Settlement Maturity Date
                </span>
              </div>
              <label className="flex items-center space-x-1.5 text-xs text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCustomMaturity}
                  onChange={(e) => {
                    setUseCustomMaturity(e.target.checked);
                    if (e.target.checked && !customMaturityDate) {
                      setCustomMaturityDate(autoMaturityDate);
                    }
                  }}
                  className="rounded text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
                />
                <span className="text-[11px] font-medium">
                  Custom Maturity Date
                </span>
              </label>
            </div>

            {useCustomMaturity ? (
              <div className="space-y-1">
                <input
                  type="date"
                  value={customMaturityDate}
                  onChange={(e) => setCustomMaturityDate(e.target.value)}
                  required={useCustomMaturity}
                  className="w-full text-xs font-medium text-gray-900 px-3.5 py-2 bg-white border border-blue-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs font-mono"
                />
                <span className="text-[11px] text-gray-400">
                  Custom maturity date manually specified by admin.
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between text-xs px-3 py-2 bg-blue-50/60 rounded-xl border border-blue-100 text-blue-900">
                <span className="font-medium">Calculated Maturity:</span>
                <span className="font-mono font-bold text-blue-700">
                  {displayMaturityDate || "Select valid payment date"}
                </span>
              </div>
            )}
          </div>

          {/* Optional Narration / Note */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
              Reference / Operational Note{" "}
              <span className="text-gray-400 font-normal">(Optional)</span>
            </label>
            <input
              type="text"
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              placeholder="e.g. Direct wire transfer, deposit ref #98721, manual bank credit"
              className="w-full text-xs text-gray-900 px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
            <span className="text-[11px] text-gray-400">
              Recorded in the activity timeline and payment upload history.
            </span>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-gray-100 bg-white flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || !selectedPayoutName || !amount}
            className="inline-flex items-center space-x-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <ArrowPathIcon className="w-4 h-4 animate-spin" />
                <span>Applying Payment...</span>
              </>
            ) : (
              <>
                <CheckCircleIcon className="w-4 h-4" />
                <span>Apply Payment</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
