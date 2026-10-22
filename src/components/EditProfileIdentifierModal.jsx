import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import useAxiosPrivate from '../hooks/useAxiosPrivate';
import { toast } from 'react-toastify';
import { XMarkIcon, IdentificationIcon, CheckIcon } from '@heroicons/react/24/outline';

export default function EditProfileIdentifierModal({
  isOpen,
  onClose,
  payoutName,
  onUpdated,
}) {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();
  const [profileIdentifier, setProfileIdentifier] = useState('');

  useEffect(() => {
    if (payoutName) {
      setProfileIdentifier(payoutName.profileIdentifier || '');
    }
  }, [payoutName, isOpen]);

  const { mutate: updateIdentifier, isPending } = useMutation({
    mutationFn: (data) =>
      axios.patch(`/payout-names/${payoutName?._id}/profile-identifier`, data),
    onSuccess: (res) => {
      toast.success(res.data.message || 'Profile identifier updated successfully');
      queryClient.invalidateQueries(['admin-payout-names']);
      queryClient.invalidateQueries(['payout-names']);
      queryClient.invalidateQueries(['client-inventory']);
      queryClient.invalidateQueries(['subaccount-inventory']);
      queryClient.invalidateQueries(['admin-daily-report']);
      if (onUpdated) onUpdated(res.data.data);
      onClose();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || 'Failed to update profile identifier');
    },
  });

  if (!isOpen || !payoutName) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    updateIdentifier({ profileIdentifier });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transform transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <IdentificationIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Edit Profile Identifier
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                {payoutName.name}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Profile Identifier
            </label>
            <div className="relative">
              <input
                type="text"
                value={profileIdentifier}
                onChange={(e) => setProfileIdentifier(e.target.value)}
                placeholder="e.g. Campaign-Alpha, Profile-12, Team-West"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                autoFocus
              />
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              This non-unique string allows grouping or identifying this payout name. It can be used to search across reports, inventories, and payout tables.
            </p>
          </div>

          {/* Target details card */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/60 dark:border-slate-800 text-xs space-y-1 text-slate-600 dark:text-slate-400">
            <div className="flex justify-between">
              <span className="font-medium text-slate-500">Account:</span>
              <span className="font-mono text-slate-800 dark:text-slate-200">{payoutName.accountNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium text-slate-500">Routing:</span>
              <span className="font-mono text-slate-800 dark:text-slate-200">{payoutName.routingNumber}</span>
            </div>
          </div>

          {/* Action Buttons */}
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
              className="inline-flex items-center space-x-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 rounded-xl shadow-sm transition disabled:opacity-50"
            >
              {isPending ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <CheckIcon className="w-4 h-4" />
              )}
              <span>{isPending ? 'Saving...' : 'Save Identifier'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
