import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import { toast } from 'react-toastify';
import {
  XMarkIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  ClockIcon,
  BanknotesIcon,
  InformationCircleIcon,
  CheckCircleIcon,
  ShieldExclamationIcon
} from '@heroicons/react/24/outline';

export default function ReverseUploadModal({ isOpen, onClose, historyId, onSuccess }) {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [searchFilter, setSearchFilter] = useState('');

  // Fetch reversal preview when modal is opened with a valid historyId
  const {
    data: previewData,
    isLoading: isLoadingPreview,
    isError: isPreviewError,
    error: previewError,
    refetch: refetchPreview
  } = useQuery({
    queryKey: ['reversal-preview', historyId],
    queryFn: () => axios.get(`/payments/upload-histories/${historyId}/reversal-preview`),
    enabled: !!isOpen && !!historyId,
    staleTime: 0,
  });

  const preview = previewData?.data?.data || null;

  // Reset form when modal opens or closes
  useEffect(() => {
    if (isOpen) {
      setReason('');
      setSearchFilter('');
    }
  }, [isOpen, historyId]);

  // Execute reversal mutation
  const { mutate: executeReversal, isPending: isReversing } = useMutation({
    mutationFn: (reversalReason) =>
      axios.post(`/payments/upload-histories/${historyId}/reverse`, { reason: reversalReason }),
    onSuccess: (res) => {
      toast.success(res.data?.message || 'Payment upload reversed successfully.');
      queryClient.invalidateQueries(['payment-upload-histories']);
      queryClient.invalidateQueries(['admin-payout-names']);
      queryClient.invalidateQueries(['daily-report']);
      if (onSuccess) onSuccess();
      onClose();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || 'Failed to reverse payment upload.');
    }
  });

  if (!isOpen) return null;

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!reason.trim() || reason.trim().length < 3) {
      toast.warning('Please enter a valid reason for the reversal.');
      return;
    }
    executeReversal(reason.trim());
  };

  // Filter items in preview table
  const filteredItems = (preview?.items || []).filter((item) => {
    if (!searchFilter.trim()) return true;
    const term = searchFilter.toLowerCase();
    return (
      item.name?.toLowerCase().includes(term) ||
      item.clientLabel?.toLowerCase().includes(term) ||
      item.currentStatus?.toLowerCase().includes(term)
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md overflow-y-auto"
      id="reverse-upload-modal-backdrop"
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl overflow-hidden border border-gray-100 flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150"
        id="reverse-upload-modal"
      >
        {/* Modal Header */}
        <div className="px-6 py-4.5 bg-gradient-to-r from-rose-50 via-red-50 to-orange-50 border-b border-rose-100 flex items-start justify-between">
          <div className="flex items-start space-x-3.5">
            <div className="p-2.5 bg-rose-100/80 text-rose-700 rounded-xl border border-rose-200 shadow-2xs mt-0.5">
              <ExclamationTriangleIcon className="w-6 h-6 text-rose-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 tracking-tight">
                Reverse Payment Upload
              </h2>
              <p className="text-xs text-gray-600 mt-0.5 flex flex-wrap items-center gap-1.5 font-medium">
                <span className="font-semibold text-gray-800">{preview?.fileName || 'Payment File'}</span>
                <span>•</span>
                <span>Uploaded {preview?.createdAt ? new Date(preview.createdAt).toLocaleString() : '—'}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-white/80 transition-colors"
            title="Close"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm flex-1">
          {isLoadingPreview ? (
            <div className="py-16 text-center space-y-3">
              <ArrowPathIcon className="w-8 h-8 animate-spin mx-auto text-rose-600" />
              <p className="text-sm font-medium text-gray-600">Calculating reversal preview and checking payout names...</p>
            </div>
          ) : isPreviewError ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 space-y-2">
              <p className="font-semibold">Failed to load reversal preview</p>
              <p className="text-xs text-rose-700">{previewError?.response?.data?.message || 'Server error'}</p>
              <button
                type="button"
                onClick={() => refetchPreview()}
                className="mt-2 text-xs font-semibold px-3 py-1 bg-rose-600 text-white rounded-lg hover:bg-rose-700 transition-colors"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {/* Window / Status Banner */}
              {preview?.isReversed ? (
                <div className="p-4 bg-gray-100 border border-gray-300 rounded-xl flex items-start space-x-3 text-gray-800">
                  <ShieldExclamationIcon className="w-5 h-5 text-gray-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold text-gray-900">This Upload Has Already Been Reversed</p>
                    <p className="text-xs text-gray-600 mt-0.5">
                      Reversed on {new Date(preview.reversedAt).toLocaleString()} by {preview.reversedBy?.email || 'admin'}.
                    </p>
                    {preview.reversalReason && (
                      <p className="text-xs text-gray-700 mt-1 italic bg-white/70 p-2 rounded border border-gray-200">
                        Reason: &quot;{preview.reversalReason}&quot;
                      </p>
                    )}
                  </div>
                </div>
              ) : preview?.isExpired ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start space-x-3 text-amber-900">
                  <ClockIcon className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold text-amber-950">48-Hour Reversal Window Expired</p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      This document was uploaded {Math.floor(preview.diffHours)} hours ago. For compliance and accounting integrity, reversals are only permitted within 48 hours of upload.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-900">
                  <div className="flex items-center space-x-2">
                    <CheckCircleIcon className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Reversal Window Eligible</p>
                      <p className="text-xs text-emerald-700">
                        Upload is eligible for reversal. Window expires in <span className="font-bold">{preview?.hoursRemaining} hours</span>.
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 text-xs font-bold bg-white text-emerald-700 border border-emerald-300 rounded-lg shadow-2xs">
                    48h Window Active
                  </span>
                </div>
              )}

              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Names To Reverse</span>
                  <p className="text-xl font-bold text-gray-900 mt-1">
                    {preview?.itemsCount || 0} <span className="text-xs font-normal text-gray-500">of {preview?.totalMatched || 0}</span>
                  </p>
                </div>
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-600">Total Deducted</span>
                  <p className="text-xl font-bold text-rose-700 mt-1">
                    -${(preview?.totalReversalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Total In File</span>
                  <p className="text-xl font-bold text-gray-900 mt-1">
                    {preview?.totalProcessed || 0} <span className="text-xs font-normal text-gray-500">rows</span>
                  </p>
                </div>
              </div>

              {/* Warnings callout */}
              {preview?.warnings && preview.warnings.length > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1 text-xs text-amber-800">
                  <p className="font-bold flex items-center space-x-1.5 text-amber-900">
                    <ExclamationTriangleIcon className="w-4 h-4 text-amber-600" />
                    <span>Important Notices:</span>
                  </p>
                  <ul className="list-disc list-inside space-y-0.5 pl-1">
                    {preview.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* What will happen info box */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs text-slate-700">
                <p className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center space-x-1.5">
                  <InformationCircleIcon className="w-4 h-4 text-slate-600" />
                  <span>What will happen upon reversal:</span>
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-1">
                  <div className="flex items-start space-x-2">
                    <span className="text-rose-500 font-bold">•</span>
                    <span><strong>Amounts Deducted:</strong> Payments applied by this file will be subtracted from each payout name.</span>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-rose-500 font-bold">•</span>
                    <span><strong>Status Reset:</strong> Names with $0 remaining will revert to <em>Not Received</em> and maturity dates cleared.</span>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-rose-500 font-bold">•</span>
                    <span><strong>Audit Logged:</strong> A permanent <code>Payment Reversed</code> entry will be created on each payout name with your reason.</span>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-rose-500 font-bold">•</span>
                    <span><strong>Locked Permanently:</strong> Once reversed, this upload document cannot be reversed again.</span>
                  </div>
                </div>
              </div>

              {/* Items Breakdown Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                    Affected Payout Names Breakdown ({preview?.items?.length || 0})
                  </h4>
                  <input
                    type="text"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Search names in this upload..."
                    className="px-2.5 py-1 text-xs border border-gray-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:border-rose-500 outline-none w-56"
                  />
                </div>

                <div className="max-h-52 overflow-y-auto border border-gray-200 rounded-xl">
                  <table className="min-w-full divide-y divide-gray-200 text-xs">
                    <thead className="bg-gray-50 sticky top-0 z-10">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase tracking-wider">#</th>
                        <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase tracking-wider">Payout Name</th>
                        <th className="px-3 py-2 text-left font-semibold text-gray-600 uppercase tracking-wider">Client</th>
                        <th className="px-3 py-2 text-right font-semibold text-gray-600 uppercase tracking-wider">In File</th>
                        <th className="px-3 py-2 text-right font-semibold text-gray-600 uppercase tracking-wider">Current ➔ New</th>
                        <th className="px-3 py-2 text-center font-semibold text-gray-600 uppercase tracking-wider">Status Change</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {filteredItems.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="px-4 py-6 text-center text-gray-500 italic">
                            No matching payout names found.
                          </td>
                        </tr>
                      ) : (
                        filteredItems.map((item, idx) => (
                          <tr key={idx} className="hover:bg-rose-50/30 transition-colors">
                            <td className="px-3 py-2 text-gray-400 font-mono">{item.rowNum || idx + 1}</td>
                            <td className="px-3 py-2 font-medium text-gray-900">
                              <div>{item.name}</div>
                              {item.warning && (
                                <div className="text-[10px] text-amber-700 font-semibold">{item.warning}</div>
                              )}
                            </td>
                            <td className="px-3 py-2 text-gray-600 truncate max-w-[130px]" title={item.clientLabel}>
                              {item.clientLabel}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-rose-600 font-mono">
                              -${item.uploadAmount?.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-right text-gray-700 font-mono">
                              <span className="text-gray-500">${item.currentAmount?.toFixed(2)}</span>
                              <span className="mx-1 text-gray-400">➔</span>
                              <span className="font-bold text-gray-900">${item.newAmount?.toFixed(2)}</span>
                            </td>
                            <td className="px-3 py-2 text-center">
                              <span className="inline-flex items-center space-x-1">
                                <span className="capitalize text-gray-500">{item.currentStatus?.replace('_', ' ')}</span>
                                <span className="text-gray-400">➔</span>
                                <span className={`font-semibold capitalize ${item.newStatus === 'not_received' ? 'text-amber-700' : 'text-emerald-700'}`}>
                                  {item.newStatus?.replace('_', ' ')}
                                </span>
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Reversal Reason Input */}
              <div className="space-y-1.5 pt-1">
                <label htmlFor="reversal-reason" className="block text-xs font-bold uppercase tracking-wider text-gray-800">
                  Reason for Reversal <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="reversal-reason"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={!preview?.canReverse || isReversing}
                  placeholder="Explain why this upload is being reversed (e.g. Uploaded document twice by mistake, incorrect amounts entered in sheet)..."
                  className="w-full px-3.5 py-2 text-xs border border-gray-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-shadow disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
                <p className="text-[11px] text-gray-500">
                  This explanation is permanently logged in each affected payout name&apos;s timeline and displayed on client notifications.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isReversing}
            className="px-4 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={!preview?.canReverse || !reason.trim() || isReversing || isLoadingPreview}
            className="inline-flex items-center space-x-1.5 px-5 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg shadow-sm transition-all focus:ring-2 focus:ring-offset-1 focus:ring-rose-500"
          >
            {isReversing ? (
              <>
                <ArrowPathIcon className="w-4 h-4 animate-spin" />
                <span>Reversing Upload...</span>
              </>
            ) : (
              <>
                <ExclamationTriangleIcon className="w-4 h-4" />
                <span>Confirm & Reverse Upload</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
