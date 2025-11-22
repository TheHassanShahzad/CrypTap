'use client';

import { useState } from 'react';
import { saveCredentials, isValidAddress, isValidPrivateKey } from '@/lib/storage/credentials';
import { DEFAULT_DEVELOPER_ADDRESS } from '@/lib/networks';
import { AlertCircle, Lock, Wallet } from 'lucide-react';

interface SetupModalProps {
  isOpen: boolean;
  onComplete: () => void;
}

export default function SetupModal({ isOpen, onComplete }: SetupModalProps) {
  const [merchantAddress, setMerchantAddress] = useState('');
  const [posPrivateKey, setPosPrivateKey] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validate merchant address
    if (!isValidAddress(merchantAddress)) {
      setError('Invalid merchant address format');
      return;
    }

    // Validate private key
    if (!isValidPrivateKey(posPrivateKey)) {
      setError('Invalid private key format (must be 64 hex characters)');
      return;
    }

    // Save credentials with properly checksummed addresses
    try {
      // Import ethers dynamically to checksum addresses
      import('ethers').then(({ ethers }) => {
        saveCredentials({
          merchantAddress: ethers.getAddress(merchantAddress),
          posPrivateKey: posPrivateKey.startsWith('0x') ? posPrivateKey : `0x${posPrivateKey}`,
          developerAddress: DEFAULT_DEVELOPER_ADDRESS, // Always use default developer address
        });
        onComplete();
      }).catch(() => {
        setError('Failed to process addresses');
      });
    } catch (err) {
      setError('Failed to save credentials');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 md:p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock className="w-8 h-8 text-primary-600 dark:text-primary-400" />
            </div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
              Initial Setup
            </h2>
            <p className="text-slate-600 dark:text-slate-300">
              Configure your merchant credentials to start accepting payments
            </p>
          </div>

          {/* Security Warning */}
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-6">
            <div className="flex gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900 dark:text-amber-200">
                <p className="font-semibold mb-1">Security Notice</p>
                <p>
                  Your private key will be stored encrypted in your browser's localStorage.
                  <strong> Never use your main wallet's private key!</strong> Create a dedicated
                  POS wallet with only enough funds for gas fees.
                </p>
              </div>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Merchant Address */}
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                <Wallet className="w-4 h-4 inline mr-2" />
                Merchant Address *
              </label>
              <input
                type="text"
                value={merchantAddress}
                onChange={(e) => setMerchantAddress(e.target.value)}
                placeholder="0x..."
                className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
                required
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Address where you'll receive 99.5% of payments
              </p>
            </div>

            {/* POS Private Key */}
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                <Lock className="w-4 h-4 inline mr-2" />
                POS Private Key *
              </label>
              <input
                type="password"
                value={posPrivateKey}
                onChange={(e) => setPosPrivateKey(e.target.value)}
                placeholder="Private key for deploying contracts"
                className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-primary-500 focus:border-transparent transition font-mono text-sm"
                required
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Used only for deploying payment contracts (needs gas fees)
              </p>
            </div>

            {/* Developer Fee Notice */}
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <p className="text-sm text-blue-900 dark:text-blue-200">
                <strong>Platform Fee:</strong> 0.5% developer fee is automatically included in all transactions.
              </p>
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-4 rounded-lg transition-colors shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 active:translate-y-0"
            >
              Save Configuration & Continue
            </button>
          </form>

          {/* Footer Note */}
          <p className="text-xs text-center text-slate-500 dark:text-slate-400 mt-6">
            This configuration is stored locally in your browser. You can update it anytime from the settings.
          </p>
        </div>
      </div>
    </div>
  );
}
