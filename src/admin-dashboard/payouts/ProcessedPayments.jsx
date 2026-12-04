import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import useAuth from '../../hooks/useAuth';
import SearchableSelect from '../../components/SearchableSelect';
import { toast } from 'react-toastify';
import {
  MagnifyingGlassIcon,
  ArrowDownTrayIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FunnelIcon,
  XMarkIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline';

export default function ProcessedPayments() {
  const axios = useAxiosPrivate();
  const { auth } = useAuth();
  const currentAdminId = auth?.userId || auth?.user?._id || auth?._id || '';

  const [selectedAdminId, setSelectedAdminId] = useState('all');
  const [selectedClientId, setSelectedClientId] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedTxForNames, setSelectedTxForNames] = useState(null);

  const { data: adminsData } = useQuery({
    queryKey: ['payout-admins'],
    queryFn: () => axios.get('/batch-payouts/admins'),
  });
  const admins = adminsData?.data?.data || [];

  const { data: clientsData, isLoading: isLoadingClients } = useQuery({
    queryKey: ['payout-clients', selectedAdminId],
    queryFn: () => axios.get(`/batch-payouts/clients/${selectedAdminId}`),
  });
  const clients = clientsData?.data?.data || [];

  const buildQueryParams = (overrides = {}) => {
    const params = new URLSearchParams();
    params.set('adminId', overrides.adminId ?? selectedAdminId);
    params.set('clientId', overrides.clientId ?? selectedClientId);
    params.set('sortBy', overrides.sortBy ?? sortBy);
    params.set('page', String(overrides.page ?? page));
    params.set('limit', String(overrides.limit ?? limit));
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    if (search.trim()) params.set('search', search.trim());
    return params.toString();
  };

  const { data: txResponse, isLoading, isFetching } = useQuery({
    queryKey: [
      'admin-processed-payments',
      selectedAdminId,
      selectedClientId,
      startDate,
      endDate,
      search,
      sortBy,
      page,
      limit,
    ],
    queryFn: () => axios.get(`/batch-payouts/transactions?${buildQueryParams()}`),
    keepPreviousData: true,
  });

  const transactions = txResponse?.data?.data || [];
  const total = txResponse?.data?.total || 0;
  const totalPages = txResponse?.data?.pages || 1;
  const summary = txResponse?.data?.summary || {
    totalGrossUSD: 0,
    totalFeeUSD: 0,
    totalNetUSD: 0,
    totalProfitUSD: 0,
  };

  const handleAdminChange = (adminId) => {
    setSelectedAdminId(adminId);
    setSelectedClientId('all');
    setPage(1);
  };

  const handleResetFilters = () => {
    setSelectedAdminId('all');
    setSelectedClientId('all');
    setStartDate('');
    setEndDate('');
    setSearch('');
    setSortBy('date_desc');
    setPage(1);
  };

  const formatClientName = (client) => {
    if (!client) return 'Unknown Client';
    const full = `${client.profile?.firstName || ''} ${client.profile?.lastName || ''}`.trim();
    return full || client.email || 'Unknown Client';
  };

  const formatAdminName = (admin) => {
    if (!admin) return 'Unknown Admin';
    const full = `${admin.firstName || ''} ${admin.lastName || ''}`.trim();
    return full || admin.email || 'Unknown Admin';
  };

  const handleExportCSV = async () => {
    try {
      setIsExporting(true);
      const res = await axios.get(
        `/batch-payouts/transactions?${buildQueryParams({ page: 1, limit: 'all' })}`
      );
      const allRows = res?.data?.data || [];
      if (allRows.length === 0) {
        toast.info('No processed payments to export for the current filters.');
        return;
      }

      const escapeCSV = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const headers = [
        'Date',
        'Processed By (Admin)',
        'Client',
        'Client Email',
        'Payout Names Count',
        'Payout Names Breakdown',
        'Gross (USD)',
        'Fee (%)',
        'Fee (USD)',
        'Net (USD)',
        'Currency',
        'Final Payout Amount',
        'Profit (USD)',
        'Reference ID',
        'Status',
      ];

      const lines = [
        headers.map(escapeCSV).join(','),
        ...allRows.map((tx) => {
          const items = tx.payoutItems?.length ? tx.payoutItems : tx.payoutNames || [];
          const breakdown = items
            .map((item) =>
              item.amountUSD !== undefined
                ? `${item.name || ''} ($${Number(item.amountUSD).toFixed(2)})`
                : item.name || String(item)
            )
            .join('; ');
          return [
            new Date(tx.createdAt).toISOString(),
            formatAdminName(tx.adminId),
            formatClientName(tx.clientId),
            tx.clientId?.email || '',
            items.length,
            breakdown,
            (tx.grossAmountUSD || 0).toFixed(2),
            tx.feePercentage ?? 0,
            (tx.feeAmountUSD || 0).toFixed(2),
            (tx.netAmountUSD || 0).toFixed(2),
            tx.payoutCurrency || 'USD',
            (tx.finalPayoutAmount || 0).toFixed(2),
            (tx.totalProfitUSD || 0).toFixed(2),
            tx.referenceId || '',
            tx.status || 'completed',
          ]
            .map(escapeCSV)
            .join(',');
        }),
      ];

      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `processed_payments_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to export processed payments');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Processed Payments</h1>
          <p className="mt-1 text-sm text-gray-600">
            Audit completed batch payout logs, filter by processing admin and their clients, and sort by client or date.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {currentAdminId && (
            <button
              type="button"
              onClick={() =>
                handleAdminChange(selectedAdminId === currentAdminId ? 'all' : currentAdminId)
              }
              className={`px-3 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                selectedAdminId === currentAdminId
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {selectedAdminId === currentAdminId ? 'Showing My Payouts' : 'My Processed Payouts'}
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <ArrowDownTrayIcon className="h-4 w-4" />
            <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-5 rounded-xl shadow-xs border border-gray-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
            <FunnelIcon className="h-4 w-4 text-gray-500" />
            <span>Filters & Sorting</span>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-medium text-blue-600 hover:text-blue-800 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {/* Admin Filter */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Processed By (Admin)</label>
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

          {/* Client Filter (fetched by selected admin) */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Client {selectedAdminId !== 'all' ? '(Added by Admin)' : ''}
            </label>
            <SearchableSelect
              value={selectedClientId}
              disabled={isLoadingClients}
              searchPlaceholder="Search client name or email..."
              placeholder={isLoadingClients ? 'Loading clients...' : `All Clients (${clients.length})`}
              onChange={(val) => {
                setSelectedClientId(val);
                setPage(1);
              }}
              options={[
                {
                  value: 'all',
                  label: isLoadingClients ? 'Loading clients...' : `All Clients (${clients.length})`,
                },
                ...clients.map((c) => ({
                  value: c._id,
                  label: c.profile?.firstName
                    ? `${c.profile.firstName} ${c.profile.lastName || ''}`.trim()
                    : c.email,
                  sublabel: c.profile?.firstName ? c.email : undefined,
                })),
              ]}
            />
          </div>

          {/* Start Date */}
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

          {/* End Date */}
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

          {/* Sort By */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Sort By</label>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="block w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="date_desc">Date (Newest First)</option>
              <option value="date_asc">Date (Oldest First)</option>
              <option value="client_asc">Client (A–Z) &amp; Date</option>
              <option value="client_desc">Client (Z–A) &amp; Date</option>
            </select>
          </div>

          {/* Reference Search */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Reference ID</label>
            <div className="relative">
              <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search reference..."
                className="block w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
          <p className="text-xs font-medium text-gray-500 uppercase">Transactions</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{total}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
          <p className="text-xs font-medium text-gray-500 uppercase">Gross (USD)</p>
          <p className="text-xl font-bold text-gray-900 mt-1">
            ${summary.totalGrossUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
          <p className="text-xs font-medium text-gray-500 uppercase">Fees (USD)</p>
          <p className="text-xl font-bold text-purple-700 mt-1">
            ${summary.totalFeeUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
          <p className="text-xs font-medium text-gray-500 uppercase">Net (USD)</p>
          <p className="text-xl font-bold text-blue-700 mt-1">
            ${summary.totalNetUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-gray-500 uppercase">Total Profit (USD)</p>
          <p className="text-xl font-bold text-green-700 mt-1">
            ${summary.totalProfitUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Date</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Admin</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Client</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Names</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Gross USD</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Fee</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Net USD</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Final Payout</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Profit USD</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Reference</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan="11" className="p-8 text-center text-sm text-gray-500">
                    Loading processed payments...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan="11" className="p-8 text-center text-sm text-gray-500">
                    No processed payments found for the selected filters.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600">
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-800">
                      <div className="font-medium">{formatAdminName(tx.adminId)}</div>
                      {tx.adminId?.email && (
                        <div className="text-xs text-gray-400">{tx.adminId.email}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      <div className="font-medium">{formatClientName(tx.clientId)}</div>
                      {tx.clientId?.email && (
                        <div className="text-xs text-gray-400">{tx.clientId.email}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm">
                      <button
                        type="button"
                        onClick={() => setSelectedTxForNames(tx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-200 cursor-pointer"
                        title="View payout names in this batch"
                      >
                        <DocumentTextIcon className="h-3.5 w-3.5" />
                        <span>
                          {(tx.payoutItems?.length || tx.payoutNames?.length || 0)} names
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-medium text-gray-900">
                      ${(tx.grossAmountUSD || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-right text-gray-600">
                      ${(tx.feeAmountUSD || 0).toFixed(2)} ({tx.feePercentage ?? 0}%)
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-medium text-blue-700">
                      ${(tx.netAmountUSD || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-bold text-gray-900">
                      {tx.payoutCurrency === 'KES' ? 'KES ' : '$'}
                      {(tx.finalPayoutAmount || 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      <div className="text-[11px] font-normal text-gray-400">
                        {tx.payoutCurrency} @ {tx.payoutCurrency === 'KES' ? tx.exchangeRateBuy : `${tx.exchangeRateBuy}/${tx.exchangeRateSell}`}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-semibold text-green-700">
                      ${(tx.totalProfitUSD || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs font-mono text-gray-600">
                      {tx.referenceId || '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full font-medium capitalize ${
                          tx.status === 'failed'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-green-100 text-green-700'
                        }`}
                      >
                        {tx.status || 'completed'}
                      </span>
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
            Showing page <span className="font-semibold">{page}</span> of{' '}
            <span className="font-semibold">{totalPages}</span> ({total} total)
            {isFetching && <span className="ml-2 text-blue-600">Updating...</span>}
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

      {/* Payout Names Modal */}
      {selectedTxForNames && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50">
              <div>
                <h3 className="text-base font-bold text-gray-900">Batch Payout Names</h3>
                <p className="text-xs text-gray-500">
                  {formatClientName(selectedTxForNames.clientId)} &bull; Ref:{' '}
                  {selectedTxForNames.referenceId || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTxForNames(null)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 max-h-80 overflow-y-auto divide-y divide-gray-100">
              {(() => {
                const items =
                  selectedTxForNames.payoutItems?.length > 0
                    ? selectedTxForNames.payoutItems
                    : selectedTxForNames.payoutNames || [];
                if (items.length === 0) {
                  return (
                    <p className="text-sm text-gray-500 text-center py-4">
                      No payout names attached.
                    </p>
                  );
                }
                return items.map((item, idx) => {
                  const paidAmount =
                    item.amountUSD !== undefined ? item.amountUSD : null;
                  return (
                    <div
                      key={item.payoutName || item._id || idx}
                      className="py-2.5 flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-medium text-gray-900">
                          {item.name || String(item)}
                        </p>
                        {item.accountNumber && (
                          <p className="text-xs text-gray-400 font-mono">
                            Acc: {item.accountNumber}
                          </p>
                        )}
                      </div>
                      {paidAmount !== null ? (
                        <span className="font-semibold text-gray-900">
                          ${Number(paidAmount).toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">Amount not recorded</span>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
            <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
              <div className="text-xs font-semibold text-gray-700">
                Total Gross: ${(selectedTxForNames.grossAmountUSD || 0).toFixed(2)}
              </div>
              <button
                type="button"
                onClick={() => setSelectedTxForNames(null)}
                className="px-4 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

