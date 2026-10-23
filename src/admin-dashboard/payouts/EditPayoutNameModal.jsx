import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import { toast } from 'react-toastify';
import {
  XMarkIcon,
  PencilSquareIcon,
  CheckIcon,
  BuildingLibraryIcon,
  HashtagIcon,
  UserIcon,
} from '@heroicons/react/24/outline';

export default function EditPayoutNameModal({
  isOpen,
  onClose,
  payoutName,
  onUpdated,
}) {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [routingNumber, setRoutingNumber] = useState('');

  useEffect(() => {
    if (payoutName && isOpen) {
      setName(payoutName.name || '');
      setAccountNumber(payoutName.accountNumber || '');
      setRoutingNumber(payoutName.routingNumber || '');
    }
  }, [payoutName, isOpen]);

  const { mutate: updateName, isPending } = useMutation({
    mutationFn: (data) => axios.put(`/payout-names/${payoutName?._id}`, data),
    onSuccess: (res) => {
      toast.success(res.data.message || 'Payout name updated successfully');
      queryClient.invalidateQueries(['admin-payout-names']);
      queryClient.invalidateQueries(['payout-names']);
      queryClient.invalidateQueries(['client-inventory']);
      queryClient.invalidateQueries(['subaccount-inventory']);
      queryClient.invalidateQueries(['admin-daily-report']);
      queryClient.invalidateQueries(['client-payout-names']);
      if (onUpdated) onUpdated(res.data.data);
      onClose();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || 'Failed to update payout name');
    },
  });

  if (!isOpen || !payoutName) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Payout name is required');
      return;
    }
    if (!accountNumber.trim()) {
      toast.error('Account number is required');
      return;
    }
    if (!routingNumber.trim()) {
      toast.error('Routing number is required');
      return;
    }

    updateName({
      name: name.trim(),
      accountNumber: accountNumber.trim(),
      routingNumber: routingNumber.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transform transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <PencilSquareIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Edit Payout Name Details
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Update name, account number, and routing number
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Current status info strip */}
        <div className="px-6 py-2.5 bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-400">
            <span className="font-medium">Status:</span>
            <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
              payoutName.status === 'available'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                : payoutName.status === 'allocated'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400'
                : 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400'
            }`}>
              {payoutName.status}
            </span>
            {payoutName.paymentStatus && (
              <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 capitalize">
                Payment: {payoutName.paymentStatus}
              </span>
            )}
          </div>
          {payoutName.profileIdentifier && (
            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 truncate max-w-[180px]">
              ID: {payoutName.profileIdentifier}
            </span>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Payout Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Payout Name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <UserIcon className="w-4 h-4" />
              </div>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John Doe, LLC"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              />
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Must be unique across all payout names in the database.
            </p>
          </div>

          {/* Account Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Account Number
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <HashtagIcon className="w-4 h-4" />
              </div>
              <input
                type="text"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="e.g. 1234567890"
                className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              />
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Must be unique across all payout names.
            </p>
          </div>

          {/* Routing Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Routing Number
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <BuildingLibraryIcon className="w-4 h-4" />
              </div>
              <input
                type="text"
                required
                value={routingNumber}
                onChange={(e) => setRoutingNumber(e.target.value)}
                placeholder="e.g. 021000021"
                className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              />
            </div>
          </div>

          {/* Notice */}
          <div className="p-3 bg-blue-50/60 dark:bg-blue-950/20 rounded-xl border border-blue-200/60 dark:border-blue-900/40 text-xs text-blue-800 dark:text-blue-300">
            Updating these details will automatically synchronize linked ledger payment records and create an audit log.
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center space-x-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 rounded-xl shadow-sm transition disabled:opacity-50"
            >
              {isPending ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <CheckIcon className="w-4 h-4" />
              )}
              <span>{isPending ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
