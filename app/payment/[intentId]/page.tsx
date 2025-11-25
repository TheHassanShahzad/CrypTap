'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { loadIntent, updateIntentStatus } from '@/lib/storage/intents';
import { checkInvoiceStatus, checkERC20InvoiceStatus, distributeERC20Payment } from '@/lib/web3/contracts';
import { loadCredentials } from '@/lib/storage/credentials';
import { getNetwork } from '@/lib/networks';
import { PaymentIntent, InvoiceStatus } from '@/types';
import { Copy, CheckCircle, Clock, ExternalLink, AlertCircle, Loader, ArrowLeft, Home, Wallet } from 'lucide-react';
import QRCode from 'qrcode.react';

// Wallet deep link generators
const generateWalletURI = (address: string, amount: number, currency: string, chainId: number, walletType: string): string => {
  const amountStr = amount.toString();

  switch (walletType) {
    case 'metamask':
      return `https://metamask.app.link/send/${address}@${chainId}?value=${amountStr}`;
    case 'trust':
      return `trust://send?asset=c${chainId}_t${address}&amount=${amountStr}`;
    case 'rainbow':
      return `https://rnbwapp.com/send?address=${address}&chainId=${chainId}`;
    case 'coinbase':
      return `https://go.cb-w.com/send?address=${address}&chainId=${chainId}`;
    case 'address':
    default:
      return address;
  }
};

export default function PaymentPage() {
  const params = useParams();
  const router = useRouter();
  const intentId = params.intentId as string;

  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [status, setStatus] = useState<InvoiceStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [selectedWallet, setSelectedWallet] = useState<string>('address');
  const [isDistributing, setIsDistributing] = useState(false);
  const [distributionError, setDistributionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [nfcStatus, setNfcStatus] = useState<'idle' | 'writing' | 'success' | 'error'>('idle');
  const [nfcError, setNfcError] = useState<string | null>(null);
  const [isNfcSupported, setIsNfcSupported] = useState(false);

  useEffect(() => {
    const loadedIntent = loadIntent(intentId);
    if (!loadedIntent) {
      setIsLoading(false);
      return;
    }

    setIntent(loadedIntent);

    // Calculate time remaining immediately before showing UI
    updateTimeRemaining(loadedIntent);

    checkStatus(loadedIntent);
    setIsLoading(false);

    // Start status polling
    const interval = setInterval(() => {
      checkStatus(loadedIntent);
      updateTimeRemaining(loadedIntent);
    }, 5000);

    // Update time remaining every second
    const timeInterval = setInterval(() => {
      updateTimeRemaining(loadedIntent);
    }, 1000);

    return () => {
      clearInterval(interval);
      clearInterval(timeInterval);
    };
  }, [intentId]);

  useEffect(() => {
    // Check if Web NFC is supported
    if ('NDEFReader' in window) {
      setIsNfcSupported(true);
    }
  }, []);

  const updateTimeRemaining = (intent: PaymentIntent) => {
    const now = Math.floor(Date.now() / 1000);
    const remaining = Math.max(0, intent.expiresAt - now);
    setTimeRemaining(remaining);

    if (remaining === 0 && intent.status === 'pending') {
      updateIntentStatus(intent.intentId, 'expired');
      setIntent({ ...intent, status: 'expired' });
    }
  };

  const checkStatus = async (intent: PaymentIntent) => {
    try {
      let invoiceStatus;
      if (intent.isErc20) {
        invoiceStatus = await checkERC20InvoiceStatus(intent.contractAddress, intent.network);
      } else {
        invoiceStatus = await checkInvoiceStatus(intent.contractAddress, intent.network);
      }

      setStatus(invoiceStatus);

      // For ERC20 tokens, automatically distribute when tokens are received
      if (intent.isErc20 && invoiceStatus.needsDistribution && !isDistributing && intent.status !== 'completed') {
        console.log('ERC20 tokens received, triggering automatic distribution...');
        await handleAutoDistribute(intent);
      } else if (invoiceStatus.isPaid && intent.status !== 'completed') {
        // For native currency or already distributed ERC20
        updateIntentStatus(intent.intentId, 'completed', true);
        setIntent({ ...intent, status: 'completed', notified: true });
      }
    } catch (error) {
      console.error('Failed to check status:', error);
    }
  };

  const handleAutoDistribute = async (intent: PaymentIntent) => {
    setIsDistributing(true);
    setDistributionError(null);

    try {
      console.log('Loading credentials for distribution...');
      const credentials = loadCredentials();
      if (!credentials) {
        throw new Error('Merchant credentials not found');
      }

      console.log('Distributing ERC20 tokens...');
      const result = await distributeERC20Payment(
        intent.contractAddress,
        credentials.posPrivateKey,
        intent.network
      );

      console.log('Distribution successful! TX Hash:', result.transactionHash);

      // Mark as completed
      updateIntentStatus(intent.intentId, 'completed', true);
      setIntent({ ...intent, status: 'completed', notified: true });

      // Refresh status to show distributed amounts
      setTimeout(() => {
        checkStatus(intent);
      }, 2000);
    } catch (error: any) {
      console.error('Auto-distribution failed:', error);

      // If already distributed, just mark as completed
      if (error.message?.includes('Already distributed')) {
        console.log('Payment was already distributed, marking as completed');
        updateIntentStatus(intent.intentId, 'completed', true);
        setIntent({ ...intent, status: 'completed', notified: true });

        // Refresh status
        setTimeout(() => {
          checkStatus(intent);
        }, 1000);
      } else {
        setDistributionError(error.message || 'Failed to distribute tokens');
      }
    } finally {
      setIsDistributing(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const writeToNFC = async () => {
    if (!('NDEFReader' in window)) {
      setNfcError('NFC is not supported on this device/browser');
      setNfcStatus('error');
      return;
    }

    try {
      setNfcStatus('writing');
      setNfcError(null);

      // @ts-ignore - NDEFReader is not in TypeScript types yet
      const ndef = new NDEFReader();

      // Write the URI to the NFC tag
      await ndef.write({
        records: [{ recordType: "url", data: qrValue }]
      });

      setNfcStatus('success');
      setTimeout(() => setNfcStatus('idle'), 3000);
    } catch (error: any) {
      console.error('NFC write failed:', error);
      let errorMessage = 'Failed to write to NFC tag';

      if (error.name === 'NotAllowedError') {
        errorMessage = 'NFC permission denied. Please allow NFC access.';
      } else if (error.name === 'NotSupportedError') {
        errorMessage = 'NFC is not supported on this device.';
      } else if (error.name === 'NotReadableError') {
        errorMessage = 'No NFC tag found. Please try again.';
      } else if (error.message) {
        errorMessage = error.message;
      }

      setNfcError(errorMessage);
      setNfcStatus('error');
      setTimeout(() => setNfcStatus('idle'), 5000);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const goBackToMerchant = () => {
    // Try to send message to parent window if in iframe
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'PAYMENT_COMPLETE', intentId }, '*');
    }
    // Navigate to merchant dashboard
    router.push('/merchant');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-primary-200 border-t-primary-600 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400 font-medium">Loading payment...</p>
        </div>
      </div>
    );
  }

  if (!intent) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-8 md:p-12 max-w-md w-full text-center border border-slate-200 dark:border-slate-700">
          <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-red-600 dark:text-red-400" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-4">
            Payment Not Found
          </h1>
          <p className="text-slate-600 dark:text-slate-300 mb-8">
            This payment link is invalid or has expired. Please request a new payment link from the merchant.
          </p>
          <button
            onClick={() => router.push('/merchant')}
            className="w-full bg-slate-900 dark:bg-slate-700 text-white py-4 px-6 rounded-xl font-semibold hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors text-lg"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const network = getNetwork(intent.network);
  const isExpired = timeRemaining === 0 || intent.status === 'expired';
  const isPaid = status?.isPaid || intent.status === 'completed';
  const qrValue = generateWalletURI(
    intent.contractAddress,
    intent.amount,
    intent.currency,
    intent.chainId,
    selectedWallet
  );

  const walletOptions = [
    {
      value: 'address',
      label: 'Just Address',
      icon: '📋',
      description: 'Copy address manually',
      color: 'slate'
    },
    {
      value: 'metamask',
      label: 'MetaMask',
      icon: '🦊',
      description: 'Open in MetaMask app',
      color: 'orange'
    },
    {
      value: 'trust',
      label: 'Trust Wallet',
      icon: '🛡️',
      description: 'Open in Trust Wallet',
      color: 'blue'
    },
    {
      value: 'rainbow',
      label: 'Rainbow',
      icon: '🌈',
      description: 'Open in Rainbow app',
      color: 'purple'
    },
    {
      value: 'coinbase',
      label: 'Coinbase',
      icon: '💼',
      description: 'Open in Coinbase Wallet',
      color: 'indigo'
    },
  ];

  // SUCCESS SCREEN - Payment Completed
  if (isPaid && !isDistributing) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-slate-900 dark:to-emerald-950">
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-8 md:p-12 max-w-lg w-full text-center border border-green-200 dark:border-green-900">
          {/* Success Animation */}
          <div className="relative mb-8">
            <div className="w-24 h-24 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto animate-pulse">
              <CheckCircle className="w-16 h-16 text-green-600 dark:text-green-400" />
            </div>
            <div className="absolute inset-0 w-24 h-24 mx-auto rounded-full bg-green-200 dark:bg-green-800 opacity-20 animate-ping"></div>
          </div>

          <h1 className="text-4xl font-bold text-green-900 dark:text-green-100 mb-4">
            Payment Successful!
          </h1>

          <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl p-6 mb-6 border border-green-200 dark:border-green-800">
            <div className="text-sm text-green-700 dark:text-green-300 mb-2">
              Amount Received
            </div>
            <div className="text-3xl font-bold text-green-900 dark:text-green-100 mb-1">
              {status?.amountReceived.toFixed(6)} {intent.currency}
            </div>
            <div className="text-sm text-green-600 dark:text-green-400">
              on {network?.name}
            </div>
          </div>

          <div className="space-y-3 mb-8">
            <div className="flex items-center justify-between text-sm py-2">
              <span className="text-slate-600 dark:text-slate-400">Status</span>
              <span className="font-semibold text-green-700 dark:text-green-400">
                {status?.status}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm py-2 border-t border-slate-200 dark:border-slate-700">
              <span className="text-slate-600 dark:text-slate-400">Payment ID</span>
              <span className="font-mono text-xs text-slate-900 dark:text-white">
                {intentId.slice(0, 8)}...
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <button
              onClick={goBackToMerchant}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-4 px-6 rounded-xl font-semibold transition-colors text-lg shadow-lg shadow-green-200 dark:shadow-green-900/50 flex items-center justify-center gap-2"
            >
              <Home className="w-5 h-5" />
              Create New Payment
            </button>

            <a
              href={`${network?.explorerUrl}/address/${intent.contractAddress}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white py-4 px-6 rounded-xl font-semibold hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-5 h-5" />
              View Transaction
            </a>
          </div>

          <p className="mt-8 text-sm text-slate-500 dark:text-slate-400">
            Thank you for your payment!
          </p>
        </div>
      </div>
    );
  }

  // EXPIRED SCREEN
  if (isExpired) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-red-50 via-orange-50 to-amber-50 dark:from-slate-900 dark:to-red-950">
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-8 md:p-12 max-w-lg w-full text-center border-2 border-red-200 dark:border-red-900">
          {/* Expired Icon */}
          <div className="relative mb-8">
            <div className="w-28 h-28 bg-gradient-to-br from-red-100 to-orange-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto shadow-xl">
              <Clock className="w-16 h-16 text-red-600 dark:text-red-400" />
            </div>
            <div className="absolute inset-0 w-28 h-28 mx-auto rounded-full bg-red-200 dark:bg-red-800 opacity-20 animate-pulse"></div>
          </div>

          <h1 className="text-4xl font-black text-red-900 dark:text-red-100 mb-4">
            Payment Expired
          </h1>

          <p className="text-lg text-slate-600 dark:text-slate-300 mb-8 leading-relaxed">
            This payment link has expired after 15 minutes. 
          </p>

          {/* Payment Details */}
          <div className="bg-gradient-to-br from-red-50 to-orange-50 dark:bg-red-900/20 rounded-2xl p-6 mb-6 border-2 border-red-200 dark:border-red-800">
            <div className="text-sm font-semibold text-red-700 dark:text-red-300 mb-3">
              Original Payment Request
            </div>
            <div className="space-y-3">
              <div>
                <div className="text-4xl font-black text-black mb-1">
                  {intent.amount}
                </div>
                <div className="text-xl font-bold text-red-700 dark:text-red-400">
                  {intent.currency}
                </div>
              </div>
              <div className="pt-3 border-t-2 border-red-200 dark:border-red-800">
                <div className="text-sm text-red-600 dark:text-red-400 font-medium">
                  Network: {network?.name}
                </div>
              </div>
            </div>
          </div>

          {/* Info Box */}
          <div className="bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-300 dark:border-amber-700 rounded-xl p-4 mb-8 text-left">
            <div className="flex gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900 dark:text-amber-200">
                <p className="font-bold mb-1">Why did this expire?</p>
                <p>Payment requests expire after 15 minutes for security. </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <button
              onClick={goBackToMerchant}
              className="w-full bg-gradient-to-r from-slate-900 to-slate-800 dark:from-slate-700 dark:to-slate-600 text-white py-5 px-6 rounded-xl font-bold hover:from-slate-800 hover:to-slate-700 dark:hover:from-slate-600 dark:hover:to-slate-500 transition-all text-lg shadow-xl transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Home className="w-6 h-6" />
              Create New Payment
            </button>

            <a
              href={`${network?.explorerUrl}/address/${intent.contractAddress}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white py-4 px-6 rounded-xl font-semibold hover:bg-slate-200 dark:hover:bg-slate-600 transition-all flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-5 h-5" />
              View Contract
            </a>
          </div>
        </div>
      </div>
    );
  }

  // PROCESSING/DISTRIBUTION SCREEN
  if (isDistributing) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-slate-900 dark:to-blue-950">
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-8 md:p-12 max-w-md w-full text-center border border-blue-200 dark:border-blue-900">
          <div className="relative mb-8">
            <Loader className="w-20 h-20 text-blue-600 dark:text-blue-400 mx-auto animate-spin" />
          </div>

          <h2 className="text-3xl font-bold text-blue-900 dark:text-blue-100 mb-4">
            Processing Payment
          </h2>

          <p className="text-blue-700 dark:text-blue-300 mb-6">
            Distributing tokens to merchant wallet. This will take a few seconds...
          </p>

          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-2xl p-4 border border-blue-200 dark:border-blue-800">
            <div className="text-sm text-blue-700 dark:text-blue-300 mb-1">
              Amount Received
            </div>
            <div className="text-2xl font-bold text-blue-900 dark:text-blue-100">
              {status?.amountReceived.toFixed(6)} {intent.currency}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // MAIN PAYMENT SCREEN - Awaiting Payment
  return (
    <div className="min-h-screen p-4 bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
      <div className="max-w-4xl mx-auto py-4">
        {/* Distribution Error Alert */}
        {distributionError && (
          <div className="bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-300 dark:border-amber-700 rounded-2xl p-6 mb-6 shadow-lg">
            <div className="flex items-start gap-4">
              <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-bold text-amber-900 dark:text-amber-100 mb-2">
                  Distribution Delayed
                </h3>
                <p className="text-sm text-amber-800 dark:text-amber-200 mb-2">
                  {distributionError}
                </p>
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Payment received but automatic distribution failed. You can manually distribute from the dashboard.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Main Payment Card */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-6 md:p-8 border-2 border-slate-200 dark:border-slate-700">
          {/* Timer Badge */}
          <div className="flex items-center justify-center mb-6">
            <div className={`inline-flex items-center gap-3 px-8 py-4 rounded-2xl border-2 shadow-lg ${
              timeRemaining < 300
                ? 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700'
                : 'bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700'
            }`}>
              <Clock className={`w-7 h-7 ${
                timeRemaining < 300
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`} />
              <span className={`text-4xl font-bold font-mono ${
                timeRemaining < 300
                  ? 'text-red-900 dark:text-red-100'
                  : 'text-amber-900 dark:text-amber-100'
              }`}>
                {formatTime(timeRemaining)}
              </span>
            </div>
          </div>

          {/* Amount Display */}
          <div className="text-center mb-10 pb-10 border-b-2 border-slate-200 dark:border-slate-700">
            <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mb-4 uppercase tracking-widest">
              Amount to Pay
            </p>
            <p className="text-7xl md:text-8xl font-black text-slate-900 dark:text-white mb-4 leading-none">
              {intent.amount}
            </p>
            <p className="text-3xl font-bold text-primary-600 dark:text-primary-400 mb-3">
              {intent.currency}
            </p>
            <p className="text-base text-slate-500 dark:text-slate-400 font-medium">
              {network?.name}
            </p>
          </div>

          {/* QR Code Section */}
          <div className="bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-blue-950 p-8 rounded-3xl mb-8 border-2 border-primary-200 dark:border-primary-800 shadow-inner">
            <p className="text-center text-base font-bold text-slate-800 dark:text-slate-200 mb-6 uppercase tracking-wide">
              Scan QR Code to Pay
            </p>
            <div className="bg-white p-6 rounded-2xl inline-block mx-auto shadow-xl" style={{ display: 'block', width: 'fit-content' }}>
              <QRCode
                value={qrValue}
                size={300}
                level="H"
                includeMargin={true}
                style={{ maxWidth: '100%', height: 'auto', display: 'block' }}
              />
            </div>
            <p className="text-center text-sm text-slate-600 dark:text-slate-400 mt-6">
              QR code updates when you select a wallet below
            </p>

            {/* NFC Button */}
            {isNfcSupported && (
              <div className="mt-6">
                <button
                  onClick={writeToNFC}
                  disabled={nfcStatus === 'writing'}
                  className={`w-full py-4 px-6 rounded-xl font-bold transition-all transform hover:scale-105 shadow-lg flex items-center justify-center gap-3 ${
                    nfcStatus === 'writing'
                      ? 'bg-blue-400 text-white cursor-wait'
                      : nfcStatus === 'success'
                      ? 'bg-green-500 text-white'
                      : nfcStatus === 'error'
                      ? 'bg-red-500 text-white'
                      : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white'
                  }`}
                >
                  {nfcStatus === 'writing' && (
                    <>
                      <Loader className="w-5 h-5 animate-spin" />
                      <span>Hold NFC tag near device...</span>
                    </>
                  )}
                  {nfcStatus === 'success' && (
                    <>
                      <CheckCircle className="w-5 h-5" />
                      <span>Written to NFC!</span>
                    </>
                  )}
                  {nfcStatus === 'error' && (
                    <>
                      <AlertCircle className="w-5 h-5" />
                      <span>NFC Failed</span>
                    </>
                  )}
                  {nfcStatus === 'idle' && (
                    <>
                      <span className="text-2xl">📱</span>
                      <span>Write to NFC Tag</span>
                    </>
                  )}
                </button>
                {nfcError && (
                  <p className="text-center text-sm text-red-600 dark:text-red-400 mt-3 font-medium">
                    {nfcError}
                  </p>
                )}
                {nfcStatus === 'idle' && !nfcError && (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400 mt-3">
                    Tap to write payment URI to an NFC tag
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Wallet Selector - IMPROVED */}
          <div className="mb-8">
            <div className="flex items-center justify-center gap-2 mb-6">
              <Wallet className="w-5 h-5 text-slate-600 dark:text-slate-400" />
              <p className="text-center text-lg font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                Choose Your Wallet
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {walletOptions.map((wallet) => (
                <button
                  key={wallet.value}
                  onClick={() => setSelectedWallet(wallet.value)}
                  className={`relative p-5 rounded-2xl border-3 transition-all duration-300 transform hover:scale-[1.02] text-left ${
                    selectedWallet === wallet.value
                      ? 'border-primary-600 bg-gradient-to-br from-primary-50 to-blue-50 dark:from-primary-900/40 dark:to-blue-900/40 shadow-xl scale-[1.02]'
                      : 'border-slate-300 dark:border-slate-600 hover:border-primary-400 dark:hover:border-primary-500 bg-white dark:bg-slate-900 hover:shadow-lg'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`text-5xl ${selectedWallet === wallet.value ? 'scale-110' : ''} transition-transform`}>
                      {wallet.icon}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-lg font-bold ${
                          selectedWallet === wallet.value
                            ? 'text-primary-900 dark:text-primary-100'
                            : 'text-slate-900 dark:text-white'
                        }`}>
                          {wallet.label}
                        </span>
                        {selectedWallet === wallet.value && (
                          <CheckCircle className="w-5 h-5 text-primary-600 dark:text-primary-400 animate-in" />
                        )}
                      </div>
                      <p className={`text-sm ${
                        selectedWallet === wallet.value
                          ? 'text-primary-700 dark:text-primary-300'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}>
                        {wallet.description}
                      </p>
                    </div>
                  </div>

                  {/* Selected indicator */}
                  {selectedWallet === wallet.value && (
                    <div className="absolute top-3 right-3 w-3 h-3 bg-primary-600 rounded-full animate-pulse"></div>
                  )}
                </button>
              ))}
            </div>

            <div className="mt-6 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
              <p className="text-sm text-blue-900 dark:text-blue-100 text-center font-medium">
                💡 <strong>Tip:</strong> Select your wallet type for optimized payment links and QR codes
              </p>
            </div>
          </div>

          {/* Contract Address */}
          <div className="mb-8 p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-700">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-4 text-center uppercase tracking-wide">
              Or Send Directly to Contract
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <code className="flex-1 bg-white dark:bg-slate-800 px-5 py-4 rounded-xl text-sm font-mono text-slate-900 dark:text-white break-all border-2 border-slate-300 dark:border-slate-600">
                {intent.contractAddress}
              </code>
              <button
                onClick={() => copyToClipboard(intent.contractAddress)}
                className={`px-8 py-4 rounded-xl font-bold transition-all transform hover:scale-105 shadow-lg ${
                  copied
                    ? 'bg-green-500 text-white'
                    : 'bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white'
                }`}
              >
                {copied ? (
                  <span className="flex items-center gap-2 justify-center">
                    <CheckCircle className="w-5 h-5" />
                    Copied!
                  </span>
                ) : (
                  <span className="flex items-center gap-2 justify-center">
                    <Copy className="w-5 h-5" />
                    Copy
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Status Info */}
          {status && (
            <div className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900/50 dark:to-slate-800/50 rounded-2xl p-6 mb-6 border-2 border-slate-200 dark:border-slate-700">
              {/* ERC20 Distribution Notice */}
              {intent.isErc20 && status.needsDistribution && !isDistributing && (
                <div className="mb-5 p-4 bg-blue-100 dark:bg-blue-900/40 border-2 border-blue-300 dark:border-blue-700 rounded-xl">
                  <p className="text-base font-bold text-blue-900 dark:text-blue-100 flex items-center gap-2 justify-center">
                    <CheckCircle className="w-6 h-6" />
                    Tokens received! Auto-distribution starting...
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-2 font-bold uppercase tracking-wide">Status</p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white">
                    {status.status}
                  </p>
                </div>
                <div className="text-center p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-2 font-bold uppercase tracking-wide">Received</p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white">
                    {status.amountReceived > 0 ? status.amountReceived.toFixed(4) : '0.00'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <a
              href={`${network?.explorerUrl}/address/${intent.contractAddress}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white py-4 px-6 rounded-xl font-semibold hover:bg-slate-200 dark:hover:bg-slate-600 transition-all text-center flex items-center justify-center gap-2 border-2 border-slate-300 dark:border-slate-600"
            >
              <ExternalLink className="w-5 h-5" />
              View on Explorer
            </a>

            <button
              onClick={goBackToMerchant}
              className="w-full bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 py-4 px-6 rounded-xl font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-all border-2 border-slate-300 dark:border-slate-600 flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-5 h-5" />
              Back to Dashboard
            </button>
          </div>
        </div>

        {/* Instructions Card */}
        {intent.isErc20 && (
          <div className="mt-6 bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-6">
            <h3 className="font-bold text-blue-900 dark:text-blue-100 mb-3 flex items-center gap-2 text-lg">
              <AlertCircle className="w-6 h-6" />
              Auto-Distribution Enabled
            </h3>
            <p className="text-sm text-blue-800 dark:text-blue-200 leading-relaxed">
              Once payment is received, tokens will be automatically distributed to your merchant wallet (99.5%) and developer wallet (0.5%). You'll see the status update in real-time.
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="text-center mt-8 text-sm text-slate-500 dark:text-slate-400">
          <p className="font-medium">Powered by Invoice System v3.0</p>
          <p className="text-xs mt-1">Secure blockchain payments • Payment detected automatically</p>
        </div>
      </div>
    </div>
  );
}
