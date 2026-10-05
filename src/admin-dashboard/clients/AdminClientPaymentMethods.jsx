import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import { toast } from 'react-toastify';
import {
  CreditCardIcon,
  PlusIcon,
  TrashIcon,
  BanknotesIcon,
  DevicePhoneMobileIcon,
  CurrencyDollarIcon,
  CheckBadgeIcon,
  StarIcon,
  PencilIcon,
  XMarkIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid';

const CURRENCIES = ['KES', 'USD',];
const CRYPTO_CURRENCIES = ['USDT', 'USDC', 'BTC', 'ETH'];
const CRYPTO_NETWORKS = {
  USDT: ['TRC20', 'ERC20', 'BEP20', 'Polygon'],
  USDC: ['ERC20', 'TRC20', 'Solana', 'Polygon'],
  BTC: ['Bitcoin'],
  ETH: ['ERC20'],
};

const emptyForm = { type: 'bank', details: {}, isDefault: false };

function getMethodIcon(methodType) {
  switch (methodType) {
    case 'mpesa': return <DevicePhoneMobileIcon className="h-5 w-5 text-green-500" />;
    case 'bank': return <BanknotesIcon className="h-5 w-5 text-blue-500" />;
    // case 'crypto': return <CurrencyDollarIcon className="h-5 w-5 text-purple-500" />;
    default: return <CreditCardIcon className="h-5 w-5 text-gray-500" />;
  }
}

function MethodLabel({ type }) {
  const labels = { mpesa: 'M-Pesa', bank: 'Bank Transfer', crypto: 'Crypto Wallet' };
  return <span>{labels[type] || type}</span>;
}

function MethodDetails({ method }) {
  if (method.type === 'mpesa') {
    return (
      <div className="text-xs text-gray-600 mt-0.5 space-y-0.5">
        <p className="font-medium text-gray-800">{method.details.name}</p>
        <p>{method.details.phone} &bull; <span className="font-semibold text-gray-700">KES</span></p>
      </div>
    );
  }
  if (method.type === 'bank') {
    return (
      <div className="text-xs text-gray-600 mt-0.5 space-y-0.5">
        <p className="font-medium text-gray-800">{method.details.bankName}</p>
        <p>{method.details.accountName}</p>
        <p className="font-mono text-gray-500">
          {method.details.accountNumber} &bull;{' '}
          <span className="font-semibold text-gray-700">{method.details.bankCurrency || 'KES'}</span>
        </p>
        {method.details.branchCode && (
          <p className="text-gray-400">Branch/SWIFT: {method.details.branchCode}</p>
        )}
      </div>
    );
  }
  if (method.type === 'crypto') {
    return (
      <div className="text-xs text-gray-600 mt-0.5 space-y-0.5">
        <p className="font-medium text-gray-800">{method.details.currency} &bull; {method.details.network}</p>
        <p className="break-all text-gray-500 font-mono">{method.details.address}</p>
      </div>
    );
  }
  return null;
}

function DeleteConfirmModal({ method, onConfirm, onCancel, isDeleting }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-sm p-5 space-y-4">
        <div className="flex items-center space-x-3">
          <span className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-red-500 flex-shrink-0">
            <ExclamationTriangleIcon className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-gray-900">Delete Payment Method?</h3>
            <p className="text-xs text-gray-500 mt-0.5">This action cannot be undone.</p>
          </div>
        </div>
        <div className="bg-gray-50 rounded-xl p-3 border border-gray-200 flex items-start space-x-3">
          {getMethodIcon(method.type)}
          <div>
            <p className="text-xs font-semibold text-gray-800"><MethodLabel type={method.type} /></p>
            <MethodDetails method={method} />
          </div>
        </div>
        <div className="flex justify-end space-x-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="px-4 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors inline-flex items-center space-x-1.5 disabled:opacity-50"
          >
            {isDeleting ? (
              <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <TrashIcon className="w-3.5 h-3.5" />
            )}
            <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function PaymentMethodForm({ form, onChange, onDetailChange, onSubmit, onCancel, isSubmitting, isEdit }) {
  const { type, details, isDefault } = form;
  const networks = CRYPTO_NETWORKS[details.currency] || [];

  const validateForm = () => {
    if (type === 'mpesa') {
      if (!details.name?.trim()) { toast.warning('Registered name is required'); return false; }
      if (!details.phone?.trim()) { toast.warning('Phone number is required'); return false; }
    }
    if (type === 'bank') {
      if (!details.bankName?.trim()) { toast.warning('Bank name is required'); return false; }
      if (!details.accountName?.trim()) { toast.warning('Account name is required'); return false; }
      if (!details.accountNumber?.trim()) { toast.warning('Account number is required'); return false; }
      if (!details.bankCurrency) { toast.warning('Currency is required'); return false; }
    }
    if (type === 'crypto') {
      if (!details.currency) { toast.warning('Cryptocurrency is required'); return false; }
      if (!details.network) { toast.warning('Network is required'); return false; }
      if (!details.address?.trim()) { toast.warning('Wallet address is required'); return false; }
    }
    return true;
  };

  const handleSaveClick = () => {
    if (validateForm()) onSubmit();
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Method Type</label>
          <select
            value={type}
            onChange={(e) => onChange('type', e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
          >
            <option value="bank">Bank Transfer</option>
            <option value="mpesa">M-Pesa</option>
            <option value="crypto">Cryptocurrency</option>
          </select>
        </div>
        <div className="flex items-end pb-1">
          <label className="inline-flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => onChange('isDefault', e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            <span className="text-xs font-semibold text-gray-700">Set as Default Method</span>
          </label>
        </div>
      </div>

      {type === 'mpesa' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Registered Name</label>
            <input
              type="text" name="name"
              value={details.name || ''}
              onChange={onDetailChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="John Doe"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Phone Number</label>
            <input
              type="text" name="phone"
              value={details.phone || ''}
              onChange={onDetailChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="+254712345678"
            />
          </div>
        </div>
      )}

      {type === 'bank' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Bank Name</label>
            <input
              type="text" name="bankName"
              value={details.bankName || ''}
              onChange={onDetailChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="e.g. KCB Bank"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Account Name</label>
            <input
              type="text" name="accountName"
              value={details.accountName || ''}
              onChange={onDetailChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="John Doe"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Account Number</label>
            <input
              type="text" name="accountNumber"
              value={details.accountNumber || ''}
              onChange={onDetailChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="1234567890"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Currency</label>
            <select
              name="bankCurrency"
              value={details.bankCurrency || ''}
              onChange={onDetailChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Select Currency</option>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Branch Code / SWIFT / Routing <span className="font-normal text-gray-400">(Optional)</span>
            </label>
            <input
              type="text" name="branchCode"
              value={details.branchCode || ''}
              onChange={onDetailChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Optional"
            />
          </div>
        </div>
      )}

      {type === 'crypto' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Cryptocurrency</label>
            <select
              name="currency"
              value={details.currency || ''}
              onChange={(e) => {
                onDetailChange(e);
                onDetailChange({ target: { name: 'network', value: '' } });
              }}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Select Currency</option>
              {CRYPTO_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Network</label>
            <select
              name="network"
              value={details.network || ''}
              onChange={onDetailChange}
              disabled={!details.currency}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-50 disabled:text-gray-400"
            >
              <option value="">Select Network</option>
              {networks.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-gray-700 mb-1">Wallet Address</label>
            <input
              type="text" name="address"
              value={details.address || ''}
              onChange={onDetailChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
              placeholder="Enter wallet address"
            />
          </div>
        </div>
      )}

      <div className="flex justify-end space-x-2 pt-2 border-t border-gray-100">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="px-4 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSaveClick}
          disabled={isSubmitting}
          className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors inline-flex items-center space-x-1.5 disabled:opacity-50"
        >
          {isSubmitting && <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />}
          <span>{isSubmitting ? 'Saving...' : isEdit ? 'Update Method' : 'Add Method'}</span>
        </button>
      </div>
    </div>
  );
}

export default function AdminClientPaymentMethods({
  clientId,
  clientName,
  methods = [],
  onRefetch,
  isModal = false,
  isOpen = true,
  onClose,
}) {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();
  const [formMode, setFormMode] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState(null);

  if (isModal && !isOpen) return null;

  const invalidate = () => {
    queryClient.invalidateQueries(['client', clientId]);
    if (onRefetch) onRefetch();
  };

  const addMutation = useMutation({
    mutationFn: (payload) => axios.post(`/users/${clientId}/payment-methods`, payload),
    onSuccess: () => { toast.success('Payment method added'); invalidate(); closeForm(); },
    onError: (err) => toast.error(err?.response?.data?.message || 'Failed to add payment method'),
  });

  const editMutation = useMutation({
    mutationFn: (payload) => axios.put(`/users/${clientId}/payment-methods/${editingId}`, payload),
    onSuccess: () => { toast.success('Payment method updated'); invalidate(); closeForm(); },
    onError: (err) => toast.error(err?.response?.data?.message || 'Failed to update payment method'),
  });

  const deleteMutation = useMutation({
    mutationFn: (methodId) => axios.delete(`/users/${clientId}/payment-methods/${methodId}`),
    onSuccess: () => { toast.success('Payment method deleted'); invalidate(); setDeleteTarget(null); },
    onError: (err) => toast.error(err?.response?.data?.message || 'Failed to delete payment method'),
  });

  const defaultMutation = useMutation({
    mutationFn: (methodId) => axios.patch(`/users/${clientId}/payment-methods/${methodId}/default`),
    onSuccess: () => { toast.success('Default method updated'); invalidate(); },
    onError: (err) => toast.error(err?.response?.data?.message || 'Failed to set default'),
  });

  const closeForm = () => {
    setFormMode(null);
    setEditingId(null);
    setForm(emptyForm);
  };

  const openAdd = () => { closeForm(); setFormMode('add'); };

  const openEdit = (method) => {
    setForm({ type: method.type, details: { ...method.details }, isDefault: method.isDefault });
    setEditingId(method._id);
    setFormMode('edit');
  };

  const handleFormChange = (field, value) => {
    if (field === 'type') {
      setForm({ type: value, details: {}, isDefault: form.isDefault });
    } else {
      setForm((prev) => ({ ...prev, [field]: value }));
    }
  };

  const handleDetailChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, details: { ...prev.details, [name]: value } }));
  };

  const handleSubmit = () => {
    const payload = { type: form.type, details: form.details, isDefault: form.isDefault };
    if (formMode === 'edit') editMutation.mutate(payload);
    else addMutation.mutate(payload);
  };

  const isSubmitting = addMutation.isPending || editMutation.isPending;

  const cardContent = (
    <div className={`bg-white ${isModal ? 'w-full max-w-xl max-h-[88vh] rounded-2xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden my-auto' : 'rounded-2xl border border-gray-100 shadow-sm overflow-hidden'}`}>
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3 bg-white flex-shrink-0">
        <div className="flex items-center space-x-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center flex-shrink-0">
            <CreditCardIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-gray-900 truncate">Payout Methods</h3>
            <p className="text-xs text-gray-500 truncate">
              {methods.length} saved method{methods.length !== 1 ? 's' : ''} for <span className="font-medium text-gray-700">{clientName || 'this client'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 flex-shrink-0">
          {formMode !== 'add' && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-500/20 transition-all whitespace-nowrap"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Add Method</span>
            </button>
          )}
          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              title="Close modal"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Body */}
      <div className={isModal ? 'overflow-y-auto flex-1' : ''}>
        {/* Add Form */}
        {formMode === 'add' && (
          <div className="px-5 py-4 bg-blue-50/40 border-b border-blue-100">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700">New Payment Method</h4>
              <button type="button" onClick={closeForm} className="text-gray-400 hover:text-gray-600 p-1 rounded-md hover:bg-blue-100/50">
                <XMarkIcon className="w-4 h-4" />
              </button>
            </div>
            <PaymentMethodForm
              form={form}
              onChange={handleFormChange}
              onDetailChange={handleDetailChange}
              onSubmit={handleSubmit}
              onCancel={closeForm}
              isSubmitting={isSubmitting}
              isEdit={false}
            />
          </div>
        )}

        {/* List or Empty State */}
        {methods.length === 0 && formMode !== 'add' ? (
          <div className="px-5 py-8 sm:py-10 text-center space-y-2">
            <div className="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-3 text-gray-400">
              <CreditCardIcon className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-gray-700">No payment methods yet</p>
            <p className="text-xs text-gray-400 max-w-xs mx-auto">
              This client hasn't added any payout methods. You can add one on their behalf.
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="mt-3 inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-all"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Add First Method</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {methods.map((method) => (
              <div key={method._id}>
                {formMode === 'edit' && editingId === method._id ? (
                  <div className="px-5 py-4 bg-amber-50/40 border-l-4 border-amber-400">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-700">Editing Method</h4>
                      <button type="button" onClick={closeForm} className="text-gray-400 hover:text-gray-600 p-1 rounded-md hover:bg-amber-100/50">
                        <XMarkIcon className="w-4 h-4" />
                      </button>
                    </div>
                    <PaymentMethodForm
                      form={form}
                      onChange={handleFormChange}
                      onDetailChange={handleDetailChange}
                      onSubmit={handleSubmit}
                      onCancel={closeForm}
                      isSubmitting={isSubmitting}
                      isEdit={true}
                    />
                  </div>
                ) : (
                  <div className="px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-gray-50/60 transition-colors">
                    <div className="flex items-start space-x-3 flex-1 min-w-0">
                      <div className="mt-0.5 flex-shrink-0">{getMethodIcon(method.type)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span className="text-xs font-bold text-gray-900">
                            <MethodLabel type={method.type} />
                          </span>
                          {method.isDefault && (
                            <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold rounded-full">
                              <CheckBadgeIcon className="w-3 h-3" />
                              <span>Default</span>
                            </span>
                          )}
                        </div>
                        <MethodDetails method={method} />
                      </div>
                    </div>

                    <div className="flex items-center space-x-0.5 flex-shrink-0">
                      {method.isDefault ? (
                        <span className="p-1.5" title="Default method">
                          <StarIconSolid className="w-4 h-4 text-amber-500" />
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => defaultMutation.mutate(method._id)}
                          disabled={defaultMutation.isPending}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-amber-500 hover:bg-amber-50 transition-colors"
                          title="Set as default"
                        >
                          <StarIcon className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(method)}
                        disabled={formMode !== null}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors disabled:opacity-40"
                        title="Edit method"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(method)}
                        disabled={formMode !== null}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-40"
                        title="Delete method"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Footer */}
      {isModal && (
        <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/80 flex items-center justify-between flex-shrink-0">
          <p className="text-xs text-gray-500">
            {methods.length} {methods.length === 1 ? 'method saved' : 'methods saved'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
          >
            Done
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {deleteTarget && (
        <DeleteConfirmModal
          method={deleteTarget}
          onConfirm={() => deleteMutation.mutate(deleteTarget._id)}
          onCancel={() => setDeleteTarget(null)}
          isDeleting={deleteMutation.isPending}
        />
      )}

      {isModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-md overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && onClose) onClose();
          }}
        >
          {cardContent}
        </div>
      ) : (
        cardContent
      )}
    </>
  );
}
