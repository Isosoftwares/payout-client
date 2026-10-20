import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { toast } from 'react-toastify';
import {
  ArrowDownTrayIcon,
  MagnifyingGlassIcon,
  CalendarDaysIcon,
  DocumentTextIcon,
  BanknotesIcon,
  ClockIcon,
  ArrowPathIcon,
  ArrowRightOnRectangleIcon,
  FunnelIcon,
  ClipboardDocumentIcon,
  ClipboardDocumentCheckIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';
import PayoutNameLogsModal from '../../components/PayoutNameLogsModal';

export default function SubaccountDashboard() {
  const axios = useAxiosPrivate();
  const navigate = useNavigate();
  const { auth, setAuth } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [claimBatchFilter, setClaimBatchFilter] = useState('');
  const [selectedNames, setSelectedNames] = useState(new Set());
  const [selectedPayoutNameForLogs, setSelectedPayoutNameForLogs] = useState(null);
  const [copiedField, setCopiedField] = useState(null);

  // Subaccount username from auth context
  const username = auth?.username || auth?.user?.username || 'Broker Subaccount';

  // Fetch claimed inventory for this subaccount
  const {
    data: inventoryData,
    isLoading: isLoadingInventory,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['subaccount-inventory', searchTerm, paymentStatusFilter],
    queryFn: () =>
      axios.get(
        `/payout-names/subaccount-inventory?search=${encodeURIComponent(searchTerm)}&paymentStatus=${paymentStatusFilter}`
      ),
    keepPreviousData: true,
  });

  const claimedNames = inventoryData?.data?.data?.claimedNames || [];

  // Group claimed names into distinct batches (newest batch first, unknown last)
  const batches = useMemo(() => {
    const map = new Map();

    claimedNames.forEach((pn) => {
      let batchKey = 'unknown';
      let batchDate = null;
      let batchTitle = 'Unknown Claim Date (Legacy Batch)';

      if (pn.claimedAt) {
        batchDate = new Date(pn.claimedAt);
        batchKey = pn.claimBatchId || `time_${batchDate.toISOString().substring(0, 16)}`;
        batchTitle = batchDate.toLocaleString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      }

      if (!map.has(batchKey)) {
        map.set(batchKey, {
          key: batchKey,
          title: batchTitle,
          date: batchDate,
          isUnknown: !batchDate,
          names: [],
        });
      }
      map.get(batchKey).names.push(pn);
    });

    const batchList = Array.from(map.values());
    batchList.sort((a, b) => {
      if (a.isUnknown && !b.isUnknown) return 1;
      if (!a.isUnknown && b.isUnknown) return -1;
      if (a.date && b.date) return b.date.getTime() - a.date.getTime();
      return 0;
    });

    return batchList;
  }, [claimedNames]);

  // Filtered batches based on claimBatchFilter
  const displayedBatches = useMemo(() => {
    if (!claimBatchFilter) return batches;
    return batches.filter((b) => b.key === claimBatchFilter);
  }, [batches, claimBatchFilter]);

  // Total visible names
  const visibleNamesCount = useMemo(() => {
    return displayedBatches.reduce((acc, b) => acc + b.names.length, 0);
  }, [displayedBatches]);

  // Financial aggregates
  const { totalReceivedUSD, maturedReadyUSD } = useMemo(() => {
    let rec = 0;
    let mat = 0;
    claimedNames.forEach((n) => {
      const amt = Number(n.amount) || 0;
      if (['received', 'matured', 'paid'].includes(n.paymentStatus)) {
        rec += amt;
      }
      if (n.paymentStatus === 'matured') {
        mat += amt;
      }
    });
    return { totalReceivedUSD: rec, maturedReadyUSD: mat };
  }, [claimedNames]);

  // Checkbox handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const allIds = new Set();
      displayedBatches.forEach((b) => b.names.forEach((n) => allIds.add(n._id)));
      setSelectedNames(allIds);
    } else {
      setSelectedNames(new Set());
    }
  };

  const handleSelectName = (id) => {
    const next = new Set(selectedNames);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedNames(next);
  };

  const handleCopy = (text, fieldId) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => {
      setCopiedField((curr) => (curr === fieldId ? null : curr));
    }, 1800);
  };

  // CSV Export functions (identical to client format)
  const formatTextCell = (val) => {
    if (val === null || val === undefined) return '';
    const str = String(val).trim();
    if (!str) return '';
    return `="` + str.replace(/"/g, '""') + `"`;
  };

  const escapeCSV = (val) => {
    const str = String(val ?? '');
    return str.includes(',') || str.includes('"') || str.includes('\n')
      ? `"${str.replace(/"/g, '""')}"`
      : str;
  };

  const downloadCSV = (namesToDownload, filename = 'payout_names.csv') => {
    if (!namesToDownload || namesToDownload.length === 0) {
      toast.info('No names available to download.');
      return;
    }

    const headers = [
      'Name',
      'Account Number',
      'Routing Number',
      'Claimed Date',
      'Amount',
      'Payment Status',
      'Maturity Date',
    ];

    const rows = namesToDownload.map((name) => [
      escapeCSV(name.name || ''),
      formatTextCell(name.accountNumber),
      formatTextCell(name.routingNumber),
      escapeCSV(name.claimedAt ? new Date(name.claimedAt).toLocaleString() : 'Unknown'),
      escapeCSV(name.amount || 0),
      escapeCSV(name.paymentStatus || 'not_received'),
      escapeCSV(
        name.maturityDate
          ? new Date(name.maturityDate).toLocaleDateString('en-CA', { timeZone: 'UTC' })
          : 'N/A'
      ),
    ]);

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', filename);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    toast.success(`Downloaded ${namesToDownload.length} name(s) in CSV`);
  };

  const downloadBatch = (batch) => {
    const safeTitle = batch.title.toLowerCase().replace(/[^a-z0-9]/g, '_');
    downloadCSV(batch.names, `payout_names_batch_${safeTitle}.csv`);
  };

  const downloadNames = () => {
    if (selectedNames.size > 0) {
      const selected = claimedNames.filter((n) => selectedNames.has(n._id));
      downloadCSV(selected, 'payout_names_selected.csv');
      return;
    }

    if (claimBatchFilter) {
      const currentBatch = displayedBatches[0];
      if (currentBatch) {
        downloadBatch(currentBatch);
        return;
      }
    }

    downloadCSV(claimedNames, 'payout_names_all.csv');
  };

  const handleLogout = async () => {
    try {
      await axios.post('/auth/logout');
      setAuth({});
      navigate('/login');
    } catch (err) {
      console.error(err);
      setAuth({});
      navigate('/login');
    }
  };

  const isAllSelected =
    visibleNamesCount > 0 && selectedNames.size >= visibleNamesCount;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shadow-xs">
              <BanknotesIcon className="w-6 h-6" />
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-bold text-gray-900 leading-tight">
                  Subaccount Portal
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                  {username}
                </span>
              </div>
              <p className="text-xs text-gray-500">
                View your claimed payout names, settlement statuses, and download claimed batches.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={handleLogout}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:text-red-700 bg-gray-100 hover:bg-red-50 rounded-lg transition-colors cursor-pointer border border-gray-200 hover:border-red-200"
              title="Logout from portal"
            >
              <ArrowRightOnRectangleIcon className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Quick Metric Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-2xs">
            <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
              Claimed Names
            </div>
            <div className="text-xl font-bold font-mono text-gray-900 mt-1">
              {claimedNames.length}
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-2xs">
            <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
              Claim Batches
            </div>
            <div className="text-xl font-bold font-mono text-blue-700 mt-1">
              {batches.length}
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-2xs">
            <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
              Total Received
            </div>
            <div className="text-xl font-bold font-mono text-emerald-700 mt-1">
              ${totalReceivedUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-2xs">
            <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
              Matured Balance
            </div>
            <div className="text-xl font-bold font-mono text-purple-700 mt-1">
              ${maturedReadyUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Search, Batch Filters & Action Controls */}
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-3">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                <MagnifyingGlassIcon className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Search by name, account number, or routing..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-10 pr-4 py-2.5 bg-gray-50 focus:bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs transition-colors"
              />
            </div>

            {/* Filter Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Batch Selector */}
              <div className="relative">
                <select
                  value={claimBatchFilter}
                  onChange={(e) => setClaimBatchFilter(e.target.value)}
                  className="text-xs bg-gray-50 focus:bg-white border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-gray-700 shadow-2xs"
                >
                  <option value="">All Claim Batches ({batches.length})</option>
                  {batches.map((b) => (
                    <option key={b.key} value={b.key}>
                      Batch: {b.title} ({b.names.length} names)
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Status Selector */}
              <div className="relative">
                <select
                  value={paymentStatusFilter}
                  onChange={(e) => setPaymentStatusFilter(e.target.value)}
                  className="text-xs bg-gray-50 focus:bg-white border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-gray-700 shadow-2xs"
                >
                  <option value="">All Payment Statuses</option>
                  <option value="received">Received</option>
                  <option value="matured">Matured</option>
                  <option value="paid">Paid</option>
                  <option value="not_received">Not Received</option>
                </select>
              </div>

              {/* Refresh Button */}
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isRefetching}
                className="p-2 text-gray-500 hover:text-blue-600 bg-gray-50 hover:bg-blue-50 border border-gray-200 rounded-xl transition-colors cursor-pointer"
                title="Refresh inventory"
              >
                <ArrowPathIcon className={`w-4 h-4 ${isRefetching ? 'animate-spin text-blue-600' : ''}`} />
              </button>

              {/* Top Download Button */}
              <button
                type="button"
                onClick={downloadNames}
                disabled={claimedNames.length === 0}
                className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <ArrowDownTrayIcon className="w-4 h-4" />
                <span>
                  {selectedNames.size > 0
                    ? `Download Selected (${selectedNames.size})`
                    : claimBatchFilter
                    ? `Download Batch (${displayedBatches[0]?.names.length || 0})`
                    : `Download All (${claimedNames.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Batches & Payout Names Table */}
        <div className="bg-white rounded-2xl border border-gray-200/90 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50/80 text-gray-600 text-xs font-semibold">
                <tr>
                  <th className="px-6 py-3.5 text-left w-12">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleSelectAll}
                      disabled={claimedNames.length === 0}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      title="Select all visible names"
                    />
                  </th>
                  <th className="px-6 py-3.5 text-left">Payout Name</th>
                  <th className="px-6 py-3.5 text-left font-mono">Account Number</th>
                  <th className="px-6 py-3.5 text-left font-mono">Routing Number</th>
                  <th className="px-6 py-3.5 text-left">Claimed Date</th>
                  <th className="px-6 py-3.5 text-left">Amount ($)</th>
                  <th className="px-6 py-3.5 text-left">Payment Status</th>
                  <th className="px-6 py-3.5 text-left">Maturity Date</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200 text-xs">
                {isLoadingInventory ? (
                  <tr>
                    <td colSpan="9" className="p-12 text-center text-gray-500">
                      <ArrowPathIcon className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                      <span>Loading your claimed payout names...</span>
                    </td>
                  </tr>
                ) : displayedBatches.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="p-12 text-center space-y-2">
                      <DocumentTextIcon className="w-10 h-10 text-gray-300 mx-auto" />
                      <p className="text-sm font-semibold text-gray-700">No payout names found</p>
                      <p className="text-xs text-gray-400">
                        {searchTerm || paymentStatusFilter || claimBatchFilter
                          ? 'No claimed names match your active filter criteria.'
                          : 'No names have been claimed for your subaccount yet.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  displayedBatches.map((batch) => (
                    <React.Fragment key={batch.key}>
                      {/* Batch Header Row with Download Batch Button */}
                      <tr className="bg-gradient-to-r from-blue-50/90 via-indigo-50/40 to-blue-50/70 border-y border-blue-200/70">
                        <td colSpan="9" className="px-6 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center space-x-2">
                              <span className="p-1 rounded bg-blue-600 text-white shadow-xs">
                                <CalendarDaysIcon className="w-3.5 h-3.5" />
                              </span>
                              <span className="text-xs font-bold text-gray-900 tracking-tight">
                                {batch.isUnknown ? '🔒 ' : '📅 '}Batch: {batch.title}
                              </span>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                                {batch.names.length} {batch.names.length === 1 ? 'name' : 'names'}
                              </span>
                            </div>

                            {/* Download this Batch as CSV */}
                            <button
                              type="button"
                              onClick={() => downloadBatch(batch)}
                              className="inline-flex items-center space-x-1.5 px-3 py-1 bg-white hover:bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg border border-blue-200 shadow-xs transition-all active:scale-95 cursor-pointer"
                              title="Download this specific batch as CSV"
                            >
                              <ArrowDownTrayIcon className="w-3.5 h-3.5 text-blue-600" />
                              <span>Download Batch CSV</span>
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Names in this Batch */}
                      {batch.names.map((name) => {
                        const isSelected = selectedNames.has(name._id);
                        const hasMulti = name.hasMultiplePayments || name.paymentReceivedCount > 1;

                        return (
                          <tr
                            key={name._id}
                            className={`transition-colors ${
                              isSelected
                                ? 'bg-blue-50/50'
                                : hasMulti
                                ? 'bg-amber-50/40 hover:bg-amber-100/50 border-l-4 border-amber-400'
                                : 'hover:bg-gray-50/70'
                            }`}
                          >
                            {/* Checkbox */}
                            <td className="px-6 py-3.5 whitespace-nowrap">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleSelectName(name._id)}
                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                              />
                            </td>

                            {/* Name + Multi-Payment indicator */}
                            <td className="px-6 py-3.5 whitespace-nowrap font-medium text-gray-900">
                              <div className="flex items-center space-x-2">
                                <span className="font-bold">{name.name}</span>
                                {hasMulti && (
                                  <span
                                    className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-xs"
                                    title={`This name has received ${name.paymentReceivedCount} payments`}
                                  >
                                    ⚡ {name.paymentReceivedCount}x Payments
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Account Number with 1-click copy */}
                            <td className="px-6 py-3.5 whitespace-nowrap font-mono text-gray-600">
                              <button
                                type="button"
                                onClick={() => handleCopy(name.accountNumber, `acc_${name._id}`)}
                                className="inline-flex items-center space-x-1 hover:text-blue-600 cursor-pointer text-xs"
                                title="Click to copy account number"
                              >
                                <span>{name.accountNumber || '—'}</span>
                                {copiedField === `acc_${name._id}` ? (
                                  <ClipboardDocumentCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <ClipboardDocumentIcon className="w-3.5 h-3.5 text-gray-400 opacity-60 hover:opacity-100" />
                                )}
                              </button>
                            </td>

                            {/* Routing Number with 1-click copy */}
                            <td className="px-6 py-3.5 whitespace-nowrap font-mono text-gray-600">
                              <button
                                type="button"
                                onClick={() => handleCopy(name.routingNumber, `rout_${name._id}`)}
                                className="inline-flex items-center space-x-1 hover:text-blue-600 cursor-pointer text-xs"
                                title="Click to copy routing number"
                              >
                                <span>{name.routingNumber || '—'}</span>
                                {copiedField === `rout_${name._id}` ? (
                                  <ClipboardDocumentCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <ClipboardDocumentIcon className="w-3.5 h-3.5 text-gray-400 opacity-60 hover:opacity-100" />
                                )}
                              </button>
                            </td>

                            {/* Claimed Date */}
                            <td className="px-6 py-3.5 whitespace-nowrap text-gray-500 font-mono text-[11px]">
                              {name.claimedAt ? (
                                new Date(name.claimedAt).toLocaleString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              ) : (
                                <span className="italic text-gray-400">Legacy Batch</span>
                              )}
                            </td>

                            {/* Amount */}
                            <td className="px-6 py-3.5 whitespace-nowrap font-mono font-bold text-gray-900">
                              ${Number(name.amount || 0).toFixed(2)}
                            </td>

                            {/* Payment Status Pill */}
                            <td className="px-6 py-3.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize border ${
                                  name.paymentStatus === 'paid'
                                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                                    : name.paymentStatus === 'matured'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : name.paymentStatus === 'received'
                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                    : 'bg-gray-100 text-gray-600 border-gray-200'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                                    name.paymentStatus === 'paid'
                                      ? 'bg-purple-500'
                                      : name.paymentStatus === 'matured'
                                      ? 'bg-emerald-500'
                                      : name.paymentStatus === 'received'
                                      ? 'bg-blue-500'
                                      : 'bg-gray-400'
                                  }`}
                                />
                                {name.paymentStatus ? name.paymentStatus.replace('_', ' ') : 'Not Received'}
                              </span>
                            </td>

                            {/* Maturity Date */}
                            <td className="px-6 py-3.5 whitespace-nowrap">
                              {name.paymentStatus === 'received' && name.maturityDate ? (
                                <div className="flex flex-col">
                                  <span className="font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-[11px] w-max font-mono">
                                    {new Date(name.maturityDate).toLocaleDateString('en-US', {
                                      timeZone: 'UTC',
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric',
                                    })}
                                  </span>
                                  <span className="text-[10px] text-blue-600 font-medium mt-0.5">Maturing</span>
                                </div>
                              ) : name.paymentStatus === 'matured' && name.maturityDate ? (
                                <div className="flex flex-col">
                                  <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px] w-max font-mono">
                                    {new Date(name.maturityDate).toLocaleDateString('en-US', {
                                      timeZone: 'UTC',
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric',
                                    })}
                                  </span>
                                  <span className="text-[10px] text-emerald-600 font-medium mt-0.5">Matured</span>
                                </div>
                              ) : name.maturityDate ? (
                                <span className="text-xs text-gray-600 font-mono">
                                  {new Date(name.maturityDate).toLocaleDateString('en-US', {
                                    timeZone: 'UTC',
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                </span>
                              ) : (
                                <span className="text-gray-400 text-xs">—</span>
                              )}
                            </td>

                            {/* Actions: View Activity Logs */}
                            <td className="px-6 py-3.5 whitespace-nowrap text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedPayoutNameForLogs(name)}
                                className="inline-flex items-center space-x-1.5 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors border border-blue-200 shadow-2xs cursor-pointer"
                                title="View activity logs & timeline"
                              >
                                <DocumentTextIcon className="w-3.5 h-3.5" />
                                <span>Logs</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Activity Logs Modal */}
      <PayoutNameLogsModal
        isOpen={!!selectedPayoutNameForLogs}
        onClose={() => setSelectedPayoutNameForLogs(null)}
        payoutNameId={selectedPayoutNameForLogs?._id}
        payoutNameTitle={selectedPayoutNameForLogs?.name}
      />
    </div>
  );
}
