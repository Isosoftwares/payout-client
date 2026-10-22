import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import { toast } from 'react-toastify';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  DocumentTextIcon,
  CalendarDaysIcon,
  ArrowDownTrayIcon,
  PlusIcon,
  ArrowPathIcon,
  IdentificationIcon,
  PencilSquareIcon,
} from '@heroicons/react/24/outline';
import PayoutNameLogsModal from '../../components/PayoutNameLogsModal';
import EditProfileIdentifierModal from '../../components/EditProfileIdentifierModal';

export default function PayoutNames() {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState('');
  const [subaccountFilter, setSubaccountFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [claimBatchFilter, setClaimBatchFilter] = useState('');
  const [selectedNames, setSelectedNames] = useState(new Set());
  const [selectedPayoutNameForLogs, setSelectedPayoutNameForLogs] = useState(null);
  const [isProfileIdentifierModalOpen, setIsProfileIdentifierModalOpen] = useState(false);
  const [profileIdentifierTargetPayoutName, setProfileIdentifierTargetPayoutName] = useState(null);

  const handleOpenEditIdentifier = (payoutName) => {
    setProfileIdentifierTargetPayoutName(payoutName);
    setIsProfileIdentifierModalOpen(true);
  };

  // Claim modal state
  const [showClaimModal, setShowClaimModal] = useState(false);
  const {
    register: registerClaim,
    handleSubmit: handleClaimSubmit,
    reset: resetClaim,
    formState: { errors: claimErrors },
  } = useForm();

  // Queries
  const { data: inventoryData, isLoading: isLoadingInventory } = useQuery({
    queryKey: ['client-inventory', searchTerm, subaccountFilter, paymentStatusFilter],
    queryFn: () =>
      axios.get(
        `/payout-names/my-inventory?search=${searchTerm}&subaccount=${subaccountFilter}&paymentStatus=${paymentStatusFilter}`
      ),
    keepPreviousData: true,
  });

  const { data: subaccountsData } = useQuery({
    queryKey: ['subaccounts'],
    queryFn: () => axios.get('/subaccounts'),
  });

  const subaccounts = subaccountsData?.data?.data || [];
  const allocatedCount = inventoryData?.data?.data?.allocatedCount || 0;
  const claimedNames = inventoryData?.data?.data?.claimedNames || [];

  // Mutations
  const { mutate: claimNames, isPending: isClaiming } = useMutation({
    mutationFn: (data) => axios.post('/payout-names/claim', data),
    onSuccess: (res) => {
      toast.success(res.data.message || 'Names claimed successfully');
      queryClient.invalidateQueries(['client-inventory']);
      queryClient.invalidateQueries(['client-inventory-summary']);
      setShowClaimModal(false);
      resetClaim();
    },
    onError: (err) => toast.error(err?.response?.data?.message || 'Failed to claim names'),
  });

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedNames(new Set(claimedNames.map((n) => n._id)));
    } else {
      setSelectedNames(new Set());
    }
  };

  const handleSelectName = (id) => {
    const newSelected = new Set(selectedNames);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedNames(newSelected);
  };

  // Group claimed names into distinct batches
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

  const downloadCSV = (namesToDownload, filename = 'payout_names.csv') => {
    if (!namesToDownload || namesToDownload.length === 0) {
      toast.info('No names available to download.');
      return;
    }

    const headers = [
      'Name',
      'Account Number',
      'Routing Number',
      'Claimed For',
      'Claimed Date',
      'Amount',
      'Payment Status',
      'Maturity Date',
    ];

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

    const rows = namesToDownload.map((name) => [
      escapeCSV(name.name || ''),
      formatTextCell(name.accountNumber),
      formatTextCell(name.routingNumber),
      escapeCSV(name.claimedForSubaccount ? name.claimedForSubaccount.username || 'Subaccount' : 'Self'),
      escapeCSV(name.claimedAt ? new Date(name.claimedAt).toLocaleString() : 'Unknown'),
      escapeCSV(name.amount || 0),
      escapeCSV(name.paymentStatus || 'not_received'),
      escapeCSV(name.maturityDate ? new Date(name.maturityDate).toLocaleDateString('en-CA', { timeZone: 'UTC' }) : 'N/A'),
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
    downloadCSV(batch.names, `payout_names_${safeTitle}.csv`);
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

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 ">
      {/* Header and Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Payout Names Inventory</h1>
          <p className="mt-1 text-sm text-gray-500">
            View active claimed names, banking details, payment statuses, and export batches to CSV.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-1.5 bg-blue-50 text-blue-800 rounded-lg text-xs font-bold border border-blue-200 shadow-xs">
            Unclaimed Available: <span className="font-mono text-sm">{allocatedCount}</span>
          </div>
          <button
            onClick={() => setShowClaimModal(true)}
            disabled={allocatedCount === 0}
            className="px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:bg-gray-300 whitespace-nowrap text-xs shadow-sm transition-all inline-flex items-center space-x-1.5"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Claim Names</span>
          </button>
          <Link
            to="/client/request-payout-names"
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium whitespace-nowrap text-xs shadow-sm transition-all inline-flex items-center space-x-1.5"
          >
            <span>Request Names &rarr;</span>
          </Link>
        </div>
      </div>

      {/* Full Width Claimed Names Table Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
        {/* Filter & Actions Bar */}
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50/70 flex flex-col xl:flex-row justify-between xl:items-center gap-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Claimed Names (Active Inventory)</h2>
            <p className="text-xs text-gray-500">
              Showing {claimedNames.length} total claimed name{claimedNames.length !== 1 ? 's' : ''} across all batches.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={subaccountFilter}
              onChange={(e) => setSubaccountFilter(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs shadow-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white outline-none"
            >
              <option value="">All Accounts</option>
              <option value="self">Self (Main)</option>
              {subaccounts.map((sa) => (
                <option key={sa._id} value={sa._id}>
                  {sa.username}
                </option>
              ))}
            </select>

            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs shadow-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white outline-none font-medium"
            >
              <option value="">All Payment Statuses</option>
              <option value="received">Received</option>
              <option value="matured">Matured</option>
              <option value="paid">Paid</option>
              <option value="not_received">Not Received</option>
            </select>

            <select
              value={claimBatchFilter}
              onChange={(e) => setClaimBatchFilter(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs shadow-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white outline-none font-medium max-w-[200px] truncate"
            >
              <option value="">All Batches ({claimedNames.length})</option>
              {batches.map((b) => (
                <option key={b.key} value={b.key}>
                  {b.title} ({b.names.length})
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Search by name, account, routing, profile identifier..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs shadow-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none w-64"
            />

            <button
              onClick={downloadNames}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold whitespace-nowrap text-xs shadow-xs transition-colors inline-flex items-center space-x-1.5"
            >
              <ArrowDownTrayIcon className="w-3.5 h-3.5" />
              <span>
                {selectedNames.size > 0
                  ? `Download Selected (${selectedNames.size})`
                  : claimBatchFilter
                  ? `Download Batch (${displayedBatches[0]?.names.length || 0})`
                  : `Download All CSV (${claimedNames.length})`}
              </span>
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50/90 sticky top-0 z-10 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3.5 text-left">
                  <input
                    type="checkbox"
                    className="rounded border-gray-300 text-primary focus:ring-primary w-4 h-4"
                    checked={claimedNames.length > 0 && selectedNames.size === claimedNames.length}
                    onChange={handleSelectAll}
                  />
                </th>
                <th className="px-6 py-3.5 text-left">Name</th>
                <th className="px-6 py-3.5 text-left">Acct Number</th>
                <th className="px-6 py-3.5 text-left">Routing Number</th>
                <th className="px-6 py-3.5 text-left">Claimed For</th>
                <th className="px-6 py-3.5 text-left">Claimed Date</th>
                <th className="px-6 py-3.5 text-left">Amount</th>
                <th className="px-6 py-3.5 text-left">Payment Status</th>
                <th className="px-6 py-3.5 text-left">Maturity Date</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200 text-sm">
              {isLoadingInventory ? (
                <tr>
                  <td colSpan="10" className="p-12 text-center text-gray-500">
                    <ArrowPathIcon className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                    Loading inventory details...
                  </td>
                </tr>
              ) : displayedBatches.length === 0 ? (
                <tr>
                  <td colSpan="10" className="p-12 text-center space-y-2">
                    <DocumentTextIcon className="w-10 h-10 text-gray-300 mx-auto" />
                    <p className="text-sm font-semibold text-gray-700">No payout names claimed yet</p>
                    <p className="text-xs text-gray-400">
                      You haven't claimed any names yet, or none match your search/filter.
                    </p>
                    {allocatedCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowClaimModal(true)}
                        className="mt-2 inline-flex items-center space-x-1.5 px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-semibold shadow-xs"
                      >
                        <PlusIcon className="w-3.5 h-3.5" />
                        <span>Claim {allocatedCount} Available Names</span>
                      </button>
                    ) : (
                      <Link
                        to="/client/request-payout-names"
                        className="mt-2 inline-flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold shadow-xs"
                      >
                        <span>Request New Names &rarr;</span>
                      </Link>
                    )}
                  </td>
                </tr>
              ) : (
                displayedBatches.map((batch) => (
                  <React.Fragment key={batch.key}>
                    {/* Batch Header Row */}
                    <tr className="bg-gradient-to-r from-blue-50/90 via-indigo-50/40 to-blue-50/70 border-y border-blue-200/70">
                      <td colSpan="10" className="px-6 py-2.5">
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
                          <button
                            type="button"
                            onClick={() => downloadBatch(batch)}
                            className="inline-flex items-center space-x-1.5 px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg border border-blue-200 shadow-xs transition-all active:scale-95"
                            title="Download this specific batch as CSV"
                          >
                            <ArrowDownTrayIcon className="w-3 h-3 text-blue-600" />
                            <span>Download Batch CSV</span>
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Batch Names Rows */}
                    {batch.names.map((name) => {
                      const hasMulti = name.hasMultiplePayments || name.paymentReceivedCount > 1;
                      return (
                        <tr
                          key={name._id}
                          className={`transition-colors ${
                            selectedNames.has(name._id)
                              ? 'bg-blue-50/50'
                              : hasMulti
                              ? 'bg-amber-50/40 hover:bg-amber-100/50 border-l-4 border-amber-400'
                              : 'hover:bg-gray-50/70'
                          }`}
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <input
                              type="checkbox"
                              className="rounded border-gray-300 text-primary focus:ring-primary w-4 h-4"
                              checked={selectedNames.has(name._id)}
                              onChange={() => handleSelectName(name._id)}
                            />
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                            <div className="flex items-center space-x-2">
                              <span>{name.name}</span>
                              {hasMulti && (
                                <span
                                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-xs"
                                  title={`This name has received ${name.paymentReceivedCount} payments`}
                                >
                                  ⚡ {name.paymentReceivedCount}x Payments
                                </span>
                              )}
                            </div>
                            {/* Profile Identifier Chip */}
                            <div className="mt-1 flex items-center space-x-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditIdentifier(name)}
                                className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors cursor-pointer"
                                title="Click to view/edit profile identifier"
                              >
                                <IdentificationIcon className="w-3 h-3 text-indigo-500" />
                                <span className="font-medium truncate max-w-[140px]">
                                  {name.profileIdentifier ? name.profileIdentifier : "+ Add Identifier"}
                                </span>
                                <PencilSquareIcon className="w-2.5 h-2.5 ml-0.5 opacity-60" />
                              </button>
                            </div>
                          </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-mono">
                          {name.accountNumber}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-mono">
                          {name.routingNumber}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500">
                          {name.claimedForSubaccount ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full font-medium bg-blue-50 text-blue-700 border border-blue-200">
                              {name.claimedForSubaccount.username}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full font-medium bg-gray-100 text-gray-700 border border-gray-200">
                              Self
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-600">
                          {name.claimedAt ? (
                            <span className="font-medium text-gray-800">
                              {new Date(name.claimedAt).toLocaleString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          ) : (
                            <span className="text-gray-400 italic text-[11px]">Legacy / Unknown</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900 font-mono">
                          ${name.amount?.toFixed(2) || '0.00'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                              name.paymentStatus === 'not_received'
                                ? 'bg-gray-100 text-gray-700 border border-gray-200'
                                : name.paymentStatus === 'received'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : name.paymentStatus === 'matured'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-purple-50 text-purple-700 border border-purple-200'
                            }`}
                          >
                            {name.paymentStatus
                              ? name.paymentStatus.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())
                              : 'Not Received'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs">
                          {name.paymentStatus === 'received' && name.maturityDate ? (
                            <div className="flex flex-col">
                              <span className="font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 text-xs w-max">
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
                              <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-xs w-max">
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
                            <span className="text-gray-600">
                              {new Date(name.maturityDate).toLocaleDateString('en-US', {
                                timeZone: 'UTC',
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          ) : (
                            <span className="text-gray-400 italic">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-xs">
                          <button
                            type="button"
                            onClick={() => setSelectedPayoutNameForLogs(name)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors border border-blue-200 shadow-xs"
                            title="View Activity Logs & Narration"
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

      {/* Claim Allocated Names Modal */}
      {showClaimModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Claim Allocated Names</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                You currently have <strong className="text-gray-900 font-mono">{allocatedCount}</strong> names allocated to you.
                Specify how many names to reveal right now.
              </p>
            </div>

            <form onSubmit={handleClaimSubmit((d) => claimNames(d))} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Quantity to Claim <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max={allocatedCount}
                  placeholder="e.g. 5"
                  {...registerClaim('count', {
                    required: 'Required',
                    min: { value: 1, message: 'Minimum 1' },
                    max: { value: allocatedCount, message: `Maximum ${allocatedCount}` },
                  })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all font-mono"
                />
                {claimErrors.count && (
                  <span className="text-xs text-red-500 mt-1 block">{claimErrors.count.message}</span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Claim For (Account) <span className="text-red-500">*</span>
                </label>
                <select
                  {...registerClaim('subaccountId')}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                >
                  <option value="self">Self (Main Account)</option>
                  {subaccounts.map((sub) => (
                    <option key={sub._id} value={sub._id}>
                      Subaccount: {sub.username}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowClaimModal(false);
                    resetClaim();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isClaiming}
                  className="px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:opacity-50 inline-flex items-center space-x-1.5"
                >
                  {isClaiming && <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isClaiming ? 'Claiming...' : 'Claim Names'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Activity Logs Modal */}
      <PayoutNameLogsModal
        isOpen={!!selectedPayoutNameForLogs}
        onClose={() => setSelectedPayoutNameForLogs(null)}
        payoutNameId={selectedPayoutNameForLogs?._id}
        payoutNameTitle={selectedPayoutNameForLogs?.name}
      />

      <EditProfileIdentifierModal
        isOpen={isProfileIdentifierModalOpen}
        onClose={() => {
          setIsProfileIdentifierModalOpen(false);
          setProfileIdentifierTargetPayoutName(null);
        }}
        payoutName={profileIdentifierTargetPayoutName}
      />
    </div>
  );
}
