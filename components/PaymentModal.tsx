'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PaymentIntent } from '@/types';
import { X, ExternalLink, Monitor, Smartphone, DollarSign, Clock, Network } from 'lucide-react';

interface PaymentModalProps {
  intent: PaymentIntent | null;
  onClose: () => void;
}

export default function PaymentModal({ intent, onClose }: PaymentModalProps) {
  const router = useRouter();

  if (!intent) return null;

  const paymentUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/payment/${intent.intentId}`
    : '';

  const handleOpenPayment = () => {
    // Navigate to payment page (same window)
    router.push(`/payment/${intent.intentId}`);
  };

  const handleOpenNewWindow = () => {
    // Open in new window for customer display
    window.open(paymentUrl, '_blank', 'width=800,height=1000');
  };

  const getTimeRemaining = () => {
    const now = Math.floor(Date.now() / 1000);
    const remaining = Math.max(0, intent.expiresAt - now);

    if (remaining === 0) return 'Expired';

    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl max-w-md w-full border-2 border-slate-200 dark:border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-gradient-to-br from-primary-600 to-primary-700 text-white rounded-t-3xl p-6">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 hover:bg-white/20 rounded-xl transition"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="pr-12">
            <h2 className="text-2xl font-bold mb-1">
              Payment Ready
            </h2>
            <p className="text-primary-100 text-sm">
              Show payment page to customer
            </p>
          </div>
        </div>

        {/* Payment Details */}
        <div className="p-6 space-y-6">
          {/* Amount Display */}
          <div className="bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-blue-950 rounded-2xl p-6 border-2 border-primary-200 dark:border-primary-800">
            <div className="flex items-center justify-center gap-2 mb-3">
              <DollarSign className="w-6 h-6 text-primary-600 dark:text-primary-400" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                Amount Due
              </p>
            </div>

            <div className="text-center">
              <p className="text-6xl font-bold text-slate-900 dark:text-white mb-2">
                {intent.amount}
              </p>
              <p className="text-3xl font-semibold text-primary-600 dark:text-primary-400">
                {intent.currency}
              </p>
            </div>
          </div>

          {/* Payment Info */}
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-slate-100 dark:bg-slate-900 rounded-xl">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                <Network className="w-4 h-4" />
                <span className="text-sm font-medium">Network</span>
              </div>
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {intent.network}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-100 dark:bg-slate-900 rounded-xl">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                <Clock className="w-4 h-4" />
                <span className="text-sm font-medium">Time Remaining</span>
              </div>
              <span className="text-sm font-mono font-bold text-amber-600 dark:text-amber-400">
                {getTimeRemaining()}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3 pt-2">
            <button
              onClick={handleOpenPayment}
              className="w-full bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white font-bold py-5 rounded-xl transition-all shadow-lg shadow-primary-200 dark:shadow-primary-900/50 transform hover:scale-[1.02] flex items-center justify-center gap-3"
            >
              <Smartphone className="w-6 h-6" />
              <span className="text-lg">Show Payment Page</span>
            </button>

            <button
              onClick={handleOpenNewWindow}
              className="w-full bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-900 dark:text-white font-semibold py-4 rounded-xl transition-all flex items-center justify-center gap-2 border-2 border-slate-200 dark:border-slate-600"
            >
              <Monitor className="w-5 h-5" />
              Open in New Window
            </button>
          </div>

          {/* Info Text */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
            <p className="text-xs text-blue-800 dark:text-blue-200 text-center">
              The payment page contains QR code, wallet selection, and live payment status. All payment logic happens there automatically.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
