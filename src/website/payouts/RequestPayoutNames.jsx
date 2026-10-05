import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import { toast } from 'react-toastify';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  BoltIcon,
  PlusIcon,
  DocumentPlusIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowRightIcon,
  InboxArrowDownIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';

export default function RequestPayoutNames() {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();

  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showSpecificRequestModal, setShowSpecificRequestModal] = useState(false);
  const [historyTab, setHistoryTab] = useState('specific'); // 'specific' or 'bulk'
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [specificPage, setSpecificPage] = useState(1);
  const specificLimit = 10;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();

  const {
    register: registerSpecific,
    handleSubmit: handleSpecificSubmit,
    reset: resetSpecific,
    formState: { errors: specificErrors },
  } = useForm();

  // Queries
  const { data: requestsData, isLoading: isLoadingRequests } = useQuery({
    queryKey: ['client-allocation-requests', page, limit],
    queryFn: () => axios.get(`/payout-names/requests/me?page=${page}&limit=${limit}`),
    keepPreviousData: true,
  });

  const { data: specificRequestsData, isLoading: isLoadingSpecific } = useQuery({
    queryKey: ['client-specific-requests', specificPage, specificLimit],
    queryFn: () => axios.get(`/payout-names/specific-requests/me?page=${specificPage}&limit=${specificLimit}`),
    keepPreviousData: true,
  });

  const { data: subaccountsData } = useQuery({
    queryKey: ['subaccounts'],
    queryFn: () => axios.get('/subaccounts'),
  });

  const { data: quotaData } = useQuery({
    queryKey: ['client-self-allocation-quota'],
    queryFn: () => axios.get('/payout-names/self-allocation-quota'),
  });

  const { data: inventoryData } = useQuery({
    queryKey: ['client-inventory-summary'],
    queryFn: () => axios.get('/payout-names/my-inventory?search=&subaccount=&paymentStatus='),
  });

  const subaccounts = subaccountsData?.data?.data || [];
  const quotaInfo = quotaData?.data?.data || null;
  const allocatedCount = inventoryData?.data?.data?.allocatedCount || 0;

  const requests = requestsData?.data?.data || [];
  const totalPages = requestsData?.data?.pages || 1;
  const totalItems = requestsData?.data?.total || 0;

  const specificRequests = specificRequestsData?.data?.data || [];
  const totalSpecificPages = specificRequestsData?.data?.pages || 1;
  const totalSpecificItems = specificRequestsData?.data?.total || 0;

  // Mutations
  const { mutate: requestAllocation, isPending: isRequesting } = useMutation({
    mutationFn: (data) => axios.post('/payout-names/request', data),
    onSuccess: (res) => {
      toast.success(res?.data?.message || 'Allocation request processed successfully');
      queryClient.invalidateQueries(['client-allocation-requests']);
      queryClient.invalidateQueries(['client-inventory']);
      queryClient.invalidateQueries(['client-inventory-summary']);
      queryClient.invalidateQueries(['client-self-allocation-quota']);
      setShowRequestModal(false);
      reset();
    },
    onError: (err) => toast.error(err?.response?.data?.message || 'Failed to request allocation'),
  });

  const { mutate: requestSpecificName, isPending: isRequestingSpecific } = useMutation({
    mutationFn: (data) => axios.post('/payout-names/specific-request', data),
    onSuccess: (res) => {
      toast.success(res?.data?.message || 'Specific name requested successfully');
      queryClient.invalidateQueries(['client-specific-requests']);
      setShowSpecificRequestModal(false);
      resetSpecific();
    },
    onError: (err) => toast.error(err?.response?.data?.message || 'Failed to request specific name'),
  });

  const handlePageChange = (newPage) => {
    if (newPage > 0 && newPage <= totalPages) {
      setPage(newPage);
    }
  };

  const handleSpecificPageChange = (newPage) => {
    if (newPage > 0 && newPage <= totalSpecificPages) {
      setSpecificPage(newPage);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 ">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Request Payout Names</h1>
          <p className="mt-1 text-sm text-gray-500">
            Submit new allocation requests or custom specific names and monitor review statuses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/client/payout-names"
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
          >
            <span>View Claimed Inventory</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setShowSpecificRequestModal(true)}
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium text-xs shadow-sm transition-all"
          >
            <DocumentPlusIcon className="w-4 h-4" />
            <span>Request Specific Name</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRequestModal(true)}
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium text-xs shadow-sm transition-all"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Request Bulk Allocation</span>
          </button>
        </div>
      </div>

      {/* Info / Quota Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Daily Quota Card */}
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50/50 p-5 rounded-xl border border-blue-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
              <BoltIcon className="w-4 h-4 text-blue-600" />
              Daily Auto-Quota
            </span>
            {quotaInfo && quotaInfo.dailyLimit > 0 && (
              <span className="bg-blue-600 text-white font-mono text-[11px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                {quotaInfo.remainingToday} Left
              </span>
            )}
          </div>
          {quotaInfo && quotaInfo.dailyLimit > 0 ? (
            <div>
              <p className="text-2xl font-extrabold text-blue-900 font-mono">
                {quotaInfo.remainingToday} <span className="text-xs font-normal text-blue-700">/ {quotaInfo.dailyLimit} per day</span>
              </p>
              <p className="text-xs text-blue-700 mt-1.5 leading-relaxed">
                Requests up to this quota are <strong>approved instantly</strong> without admin review.
              </p>
            </div>
          ) : (
            <div>
              <p className="text-lg font-bold text-gray-800">Admin Approval</p>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                All requests are reviewed and approved directly by administrators.
              </p>
            </div>
          )}
        </div>

        {/* Unclaimed Names Balance */}
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Unclaimed Balance
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Ready to Claim
            </span>
          </div>
          <div>
            <p className="text-2xl font-extrabold text-gray-900 font-mono">
              {allocatedCount} <span className="text-xs font-normal text-gray-500">names</span>
            </p>
            <p className="text-xs text-gray-500 mt-1.5 flex items-center justify-between">
              <span>Already approved for your account.</span>
              <Link to="/client/payout-names" className="text-primary font-semibold hover:underline">
                Claim &rarr;
              </Link>
            </p>
          </div>
        </div>

        {/* Requests Submitted */}
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Total History
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700">
              {totalSpecificItems + totalItems} Total
            </span>
          </div>
          <div>
            <div className="flex items-baseline space-x-4">
              <div>
                <p className="text-xl font-bold text-gray-900 font-mono">{totalSpecificItems}</p>
                <p className="text-[11px] text-gray-500">Specific</p>
              </div>
              <div className="border-l border-gray-200 pl-4">
                <p className="text-xl font-bold text-gray-900 font-mono">{totalItems}</p>
                <p className="text-[11px] text-gray-500">Bulk</p>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1.5">
              Review full approvals and status history below.
            </p>
          </div>
        </div>
      </div>

      {/* Main Request History Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Card Header & Tabs */}
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Requests History</h2>
            <p className="text-xs text-gray-500">Track and inspect approval decisions, admin notes, and auto-allocations.</p>
          </div>

          <div className="flex bg-gray-200/80 p-1 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setHistoryTab('specific')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                historyTab === 'specific'
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Specific Names ({totalSpecificItems})
            </button>
            <button
              type="button"
              onClick={() => setHistoryTab('bulk')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                historyTab === 'bulk'
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Bulk Allocations ({totalItems})
            </button>
          </div>
        </div>

        {/* Tab 1: Specific Name Requests */}
        {historyTab === 'specific' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50/90 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 text-left">Date Requested</th>
                  <th className="px-6 py-3.5 text-left">Requested Name</th>
                  <th className="px-6 py-3.5 text-left">Target Account</th>
                  <th className="px-6 py-3.5 text-left">Status</th>
                  <th className="px-6 py-3.5 text-left">Notes / Details</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200 text-sm">
                {isLoadingSpecific ? (
                  <tr>
                    <td colSpan="5" className="p-8 text-center text-gray-500">
                      <ArrowPathIcon className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
                      Loading specific requests...
                    </td>
                  </tr>
                ) : specificRequests.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="p-10 text-center space-y-2">
                      <InboxArrowDownIcon className="w-8 h-8 text-gray-300 mx-auto" />
                      <p className="text-sm font-semibold text-gray-700">No specific name requests yet</p>
                      <p className="text-xs text-gray-400">Request a custom business or client payout name.</p>
                      <button
                        type="button"
                        onClick={() => setShowSpecificRequestModal(true)}
                        className="mt-2 inline-flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-all"
                      >
                        <DocumentPlusIcon className="w-3.5 h-3.5" />
                        <span>Request Specific Name</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  specificRequests.map((req) => (
                    <tr key={req._id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500">
                        {new Date(req.createdAt).toLocaleString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap font-bold text-gray-900">
                        {req.requestedName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {req.subaccount ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                            Subaccount: {req.subaccount.username}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
                            Self (Main)
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            req.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : req.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {req.status === 'approved' && <CheckCircleIcon className="w-3.5 h-3.5" />}
                          {req.status === 'rejected' && <XCircleIcon className="w-3.5 h-3.5" />}
                          {req.status === 'pending' && <ClockIcon className="w-3.5 h-3.5" />}
                          <span className="capitalize">{req.status}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-gray-600">
                        {req.status === 'rejected' && req.adminNote ? (
                          <span className="text-rose-600 font-medium bg-rose-50 px-2 py-1 rounded border border-rose-200 inline-block max-w-sm">
                            Reason: {req.adminNote}
                          </span>
                        ) : req.status === 'approved' ? (
                          <span className="text-emerald-700 font-medium">Added to Claimed Inventory</span>
                        ) : (
                          <span className="text-gray-400 italic">Awaiting Admin Review</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {totalSpecificPages > 1 && (
              <div className="px-6 py-3.5 bg-gray-50/80 border-t border-gray-200 flex items-center justify-between text-xs text-gray-600">
                <span>
                  Showing page {specificPage} of {totalSpecificPages} ({totalSpecificItems} total requests)
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => handleSpecificPageChange(specificPage - 1)}
                    disabled={specificPage === 1}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white border border-gray-300 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeftIcon className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSpecificPageChange(specificPage + 1)}
                    disabled={specificPage === totalSpecificPages}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white border border-gray-300 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-40 transition-colors"
                  >
                    <span>Next</span>
                    <ChevronRightIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Bulk Allocation Requests */}
        {historyTab === 'bulk' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50/90 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 text-left">Date Requested</th>
                  <th className="px-6 py-3.5 text-left">Quantity Requested</th>
                  <th className="px-6 py-3.5 text-left">Quantity Granted</th>
                  <th className="px-6 py-3.5 text-left">Status</th>
                  <th className="px-6 py-3.5 text-left">Allocation Mode</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200 text-sm">
                {isLoadingRequests ? (
                  <tr>
                    <td colSpan="5" className="p-8 text-center text-gray-500">
                      <ArrowPathIcon className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                      Loading bulk requests...
                    </td>
                  </tr>
                ) : requests.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="p-10 text-center space-y-2">
                      <InboxArrowDownIcon className="w-8 h-8 text-gray-300 mx-auto" />
                      <p className="text-sm font-semibold text-gray-700">No bulk allocation requests found</p>
                      <p className="text-xs text-gray-400">Request bulk batches of payout names for your business.</p>
                      <button
                        type="button"
                        onClick={() => setShowRequestModal(true)}
                        className="mt-2 inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-all"
                      >
                        <PlusIcon className="w-3.5 h-3.5" />
                        <span>Request Bulk Allocation</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  requests.map((req) => (
                    <tr key={req._id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500">
                        {new Date(req.createdAt).toLocaleString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap font-bold text-gray-900 font-mono">
                        {req.requestedCount}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-gray-700 font-mono">
                        {req.status === 'approved' ? (
                          <span className="font-bold text-emerald-700">{req.allocatedCount}</span>
                        ) : req.status === 'rejected' ? (
                          <span className="text-gray-400">0</span>
                        ) : (
                          <span className="text-amber-600 italic">Pending</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            req.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : req.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {req.status === 'approved' && <CheckCircleIcon className="w-3.5 h-3.5" />}
                          {req.status === 'rejected' && <XCircleIcon className="w-3.5 h-3.5" />}
                          {req.status === 'pending' && <ClockIcon className="w-3.5 h-3.5" />}
                          <span className="capitalize">{req.status}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-xs">
                        {req.isSelfAllocated ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            <BoltIcon className="w-3.5 h-3.5 text-blue-600" />
                            <span>Instant Auto-Quota</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full font-medium bg-gray-100 text-gray-700 border border-gray-200">
                            <span>Admin Allocation</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="px-6 py-3.5 bg-gray-50/80 border-t border-gray-200 flex items-center justify-between text-xs text-gray-600">
                <span>
                  Showing page {page} of {totalPages} ({totalItems} total requests)
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => handlePageChange(page - 1)}
                    disabled={page === 1}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white border border-gray-300 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeftIcon className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePageChange(page + 1)}
                    disabled={page === totalPages}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white border border-gray-300 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-40 transition-colors"
                  >
                    <span>Next</span>
                    <ChevronRightIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Specific Name Request Modal */}
      {showSpecificRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Request Specific Payout Name</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Enter the exact name you want. Once confirmed with bank details by an admin, it will be added directly to your claimed inventory.
                </p>
              </div>
            </div>

            <form onSubmit={handleSpecificSubmit((d) => requestSpecificName(d))} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Requested Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acme Global Services"
                  {...registerSpecific('requestedName', {
                    required: 'Name is required',
                    minLength: { value: 2, message: 'Minimum 2 characters' },
                  })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                />
                {specificErrors.requestedName && (
                  <span className="text-xs text-red-500 mt-1 block">{specificErrors.requestedName.message}</span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Assign To (Target Account) <span className="text-red-500">*</span>
                </label>
                <select
                  {...registerSpecific('subaccountId')}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                >
                  <option value="self">Self (Main Account)</option>
                  {subaccounts.map((sub) => (
                    <option key={sub._id} value={sub._id}>
                      Subaccount: {sub.username}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-gray-400 mt-1">
                  Select whether this name is for yourself or one of your subaccounts.
                </p>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowSpecificRequestModal(false);
                    resetSpecific();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isRequestingSpecific}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:opacity-50 inline-flex items-center space-x-1.5"
                >
                  {isRequestingSpecific && <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isRequestingSpecific ? 'Submitting Request...' : 'Submit Request'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Allocation Request Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Request Bulk Payout Names</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Enter the number of payout names you need allocated.
              </p>
            </div>

            {/* Quota Banner */}
            {quotaInfo && quotaInfo.dailyLimit > 0 ? (
              <div className="p-3.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                    <BoltIcon className="w-4 h-4 text-blue-600" />
                    Daily Self-Allocation Quota
                  </span>
                  <span className="bg-blue-600 text-white font-mono text-[11px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                    {quotaInfo.remainingToday} remaining today
                  </span>
                </div>
                <p className="text-xs text-blue-700 leading-relaxed">
                  Your daily quota: <strong>{quotaInfo.dailyLimit} names/day</strong> ({quotaInfo.usedToday} used today).
                  Requests up to <strong>{quotaInfo.remainingToday}</strong> will be <strong>self-allocated immediately</strong>! Any excess will be queued for Admin approval.
                </p>
              </div>
            ) : quotaInfo ? (
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-600">
                ℹ️ All requests are submitted directly to the Admin for approval.
              </div>
            ) : null}

            <form onSubmit={handleSubmit((d) => requestAllocation(d))} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Quantity Requested <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 5"
                  {...register('requestedCount', { required: 'Please enter a quantity', min: { value: 1, message: 'Minimum 1' } })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all font-mono"
                />
                {errors.requestedCount && (
                  <span className="text-xs text-red-500 mt-1 block">{errors.requestedCount.message}</span>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isRequesting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:opacity-50 inline-flex items-center space-x-1.5"
                >
                  {isRequesting && <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isRequesting ? 'Requesting...' : 'Submit Request'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
