import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import { toast } from 'react-toastify';
import {
  XMarkIcon,
  PencilSquareIcon,
  BanknotesIcon,
  CalendarDaysIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  ClockIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';

export default function UpdateLastPaymentModal({
  isOpen,
  onClose,
  payoutName,
  onSuccess,
}) {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();

  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [maturityDate, setMaturityDate] = useState('');
  const [autoMaturity, setAutoMaturity] = useState(true);

  // Status check
  const isReceived = payoutName?.paymentStatus === 'received';
  const snapshot = payoutName?.lastPaymentSnapshot;
  const hasSnapshot = Boolean(snapshot && snapshot.amount != null);
  const isEditable = isReceived && hasSnapshot;

  useEffect(() => {
    if (payoutName && isOpen) {
      const snapAmt = snapshot?.amount != null ? snapshot.amount : payoutName.amount;
      setAmount(snapAmt != null ? String(snapAmt) : '');

      const pDate = snapshot?.paymentDate || payoutName.paymentReceivedDate;
      if (pDate) {
        const d = new Date(pDate);
        setPaymentDate(d.toISOString().split('T')[0]);
      } else {
        setPaymentDate(new Date().toISOString().split('T')[0]);
      }

      const mDate = snapshot?.maturityDate || payoutName.maturityDate;
      if (mDate) {
        const d = new Date(mDate);
        setMaturityDate(d.toISOString().split('T')[0]);
      } else {
        setMaturityDate('');
      }
      setAutoMaturity(true);
    }
  }, [payoutName, isOpen, snapshot]);

  // When paymentDate changes and autoMaturity is on, estimate maturity date (+2 days or weekday shift)
  const handlePaymentDateChange = (val) => {
    setPaymentDate(val);
    if (autoMaturity && val) {
      try {
        const dt = new Date(val + 'T00:00:00Z');
        const day = dt.getUTCDay();
        let offset = 2;
        // Basic sensible preview (matches system default offsets)
        if (day === 4) offset = 4; // Thursday -> Monday
        else if (day === 5) offset = 4; // Friday -> Tuesday
        else if (day === 6) offset = 3; // Saturday -> Tuesday
        const newMaturity = new Date(dt);
        newMaturity.setUTCDate(newMaturity.getUTCDate() + offset);
        setMaturityDate(newMaturity.toISOString().split('T')[0]);
      } catch (e) {
        // Ignore date parse issues
      }
    }
  };

  const { mutate: updatePayment, isPending } = useMutation({
    mutationFn: (data) => axios.patch('/payments/update-last-payment', data),
    onSuccess: (res) => {
      toast.success(res.data.message || 'Last payment updated successfully');
      queryClient.invalidateQueries(['admin-payout-names']);
      queryClient.invalidateQueries(['payout-names']);
      queryClient.invalidateQueries(['client-inventory']);
      queryClient.invalidateQueries(['client-details']);
      queryClient.invalidateQueries(['admin-daily-report']);
      queryClient.invalidateQueries(['admin-clients']);
      if (onSuccess) onSuccess(res.data.data);
      onClose();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || 'Failed to update last payment');
    },
  });

  if (!isOpen || !payoutName) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) {
      toast.error('Please enter a valid positive payment amount');
      return;
    }
    if (!paymentDate) {
      toast.error('Please specify the payment received date');
      return;
    }

    updatePayment({
      payoutNameId: payoutName._id,
      amount: parseFloat(amount),
      paymentDate,
      maturityDate: autoMaturity ? undefined : maturityDate,
    });
  };

  const currentSnapshotAmount = snapshot?.amount != null ? snapshot.amount : payoutName.amount || 0;
  const delta = (parseFloat(amount) || 0) - currentSnapshotAmount;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transform transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-blue-50/50 to-indigo-50/50 dark:from-slate-800/40 dark:to-indigo-950/20">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <PencilSquareIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Update Last Payment Window
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Smoothly modify the last recorded payment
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

        {/* Content Body */}
        <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Target Payout Name Badge */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                {payoutName.name}
              </span>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                payoutName.paymentStatus === 'received'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400'
                  : payoutName.paymentStatus === 'matured'
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                  : payoutName.paymentStatus === 'paid'
                  ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}>
                Status: {payoutName.paymentStatus}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400">
              <div>
                <span className="text-slate-400">Account: </span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{payoutName.accountNumber}</span>
              </div>
              <div>
                <span className="text-slate-400">Routing: </span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{payoutName.routingNumber}</span>
              </div>
              {payoutName.profileIdentifier && (
                <div className="col-span-2">
                  <span className="text-slate-400">Profile Identifier: </span>
                  <span className="font-medium text-indigo-600 dark:text-indigo-400">{payoutName.profileIdentifier}</span>
                </div>
              )}
            </div>
          </div>

          {/* Validation Warnings if not editable */}
          {!isReceived ? (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-900/50 flex items-start space-x-3 text-amber-800 dark:text-amber-300">
              <ExclamationTriangleIcon className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div className="text-xs space-y-1">
                <p className="font-semibold">Update Window Closed</p>
                <p>
                  Edits are strictly permitted only when the payment status is <strong>received</strong>. 
                  This payout name is currently <strong>{payoutName.paymentStatus}</strong>.
                </p>
              </div>
            </div>
          ) : !hasSnapshot ? (
            <div className="p-4 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 flex items-start space-x-3 text-slate-700 dark:text-slate-300">
              <InformationCircleIcon className="w-5 h-5 flex-shrink-0 mt-0.5 text-slate-500" />
              <div className="text-xs space-y-1">
                <p className="font-semibold">Legacy Payment</p>
                <p>
                  This payment was recorded before the update window snapshot feature was introduced. To maintain audit integrity in production, only payments added after this feature can be edited.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-blue-50/60 dark:bg-blue-950/20 rounded-xl border border-blue-200/60 dark:border-blue-900/40 flex items-start space-x-2.5 text-blue-800 dark:text-blue-300 text-xs">
              <InformationCircleIcon className="w-4 h-4 flex-shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
              <p>
                <strong>Update Window Active:</strong> Modifying the last payment will smoothly adjust this payout name's balance, client gross totals, and the ledger record.
              </p>
            </div>
          )}

          {/* Snapshot Details Badge */}
          {hasSnapshot && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-400">
                <ClockIcon className="w-4 h-4 text-slate-400" />
                <span>Last Snapshot Amount:</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  ${currentSnapshotAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <span className="text-slate-400 capitalize">
                Via {snapshot?.source || 'upload'}
              </span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Amount Input */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Last Payment Amount (USD)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <BanknotesIcon className="w-4 h-4" />
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  disabled={!isEditable || isPending}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 transition"
                />
              </div>
              {isEditable && delta !== 0 && !isNaN(delta) && (
                <p className="mt-1.5 text-xs text-slate-500">
                  Adjustment Delta:{' '}
                  <span className={`font-semibold ${delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {delta > 0 ? `+$${delta.toFixed(2)}` : `-$${Math.abs(delta).toFixed(2)}`}
                  </span>
                </p>
              )}
            </div>

            {/* Payment Date Input */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Payment Received Date
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <CalendarDaysIcon className="w-4 h-4" />
                </div>
                <input
                  type="date"
                  required
                  disabled={!isEditable || isPending}
                  value={paymentDate}
                  onChange={(e) => handlePaymentDateChange(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 transition"
                />
              </div>
            </div>

            {/* Maturity Date Option */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Maturity Date
                </label>
                <label className="flex items-center space-x-1.5 text-xs text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoMaturity}
                    disabled={!isEditable || isPending}
                    onChange={(e) => setAutoMaturity(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Auto-calculate by rule</span>
                </label>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <CalendarDaysIcon className="w-4 h-4" />
                </div>
                <input
                  type="date"
                  disabled={!isEditable || isPending || autoMaturity}
                  value={maturityDate}
                  onChange={(e) => setMaturityDate(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 transition"
                />
              </div>
              {autoMaturity && (
                <p className="mt-1 text-xs text-slate-400">
                  Calculated automatically based on admin maturity offset settings for this weekday.
                </p>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
              >
                Close
              </button>
              {isEditable && (
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 rounded-xl shadow-sm transition disabled:opacity-50"
                >
                  {isPending ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <CheckCircleIcon className="w-4 h-4" />
                  )}
                  <span>{isPending ? 'Updating...' : 'Update Payment'}</span>
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
