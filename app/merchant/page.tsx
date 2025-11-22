'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { hasCredentials, loadCredentials, saveCredentials, clearCredentials } from '@/lib/storage/credentials';
import { saveIntent, getRecentIntents } from '@/lib/storage/intents';
import { deployInvoiceContract, deployInvoiceERC20Contract, generateIntentId } from '@/lib/web3/contracts';
import { NETWORKS, NETWORK_TOKENS, listAllNetworks, getNetwork, isNativeToken, DEFAULT_DEVELOPER_ADDRESS } from '@/lib/networks';
import { PaymentIntent } from '@/types';
import { ArrowLeft, Plus, Copy, ExternalLink, CheckCircle, Clock, XCircle, AlertTriangle, QrCode, Settings, LogOut, Wallet, TrendingUp, DollarSign, Activity, X, Eye, EyeOff, Zap, Fuel, Info } from 'lucide-react';
import QRCode from 'qrcode.react';
import { isNetworkTested, isNetworkProblematic } from '@/lib/utils';
import PaymentModal from '@/components/PaymentModal';

export default function MerchantDashboard() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [intents, setIntents] = useState<PaymentIntent[]>([]);
  const [credentials, setCredentials] = useState<any>(null);

  // Form states
  const [amount, setAmount] = useState('');
  const [network, setNetwork] = useState('polygon-amoy');
  const [selectedToken, setSelectedToken] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [creatingStatus, setCreatingStatus] = useState('');
  const [showPaymentModal, setShowPaymentModal] = useState<PaymentIntent | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showPrivateKey, setShowPrivateKey] = useState(false);
  const [showGasInfo, setShowGasInfo] = useState(false);
  const [posWalletAddress, setPosWalletAddress] = useState('');

  // Stats
  const [stats, setStats] = useState({
    total: 0,
    completed: 0,
    pending: 0,
    expired: 0,
  });

  // Initialize selectedToken when component loads or network changes
  useEffect(() => {
    const tokens = NETWORK_TOKENS[network] || [];
    if (tokens.length > 0 && !selectedToken) {
      setSelectedToken(tokens[0].address);
    }
  }, [network]);

  useEffect(() => {
    if (!hasCredentials()) {
      router.push('/');
      return;
    }

    const creds = loadCredentials();
    setCredentials(creds);

    // Derive POS wallet address from private key
    if (creds?.posPrivateKey) {
      import('ethers').then(({ ethers }) => {
        try {
          const wallet = new ethers.Wallet(creds.posPrivateKey);
          setPosWalletAddress(wallet.address);
        } catch (error) {
          console.error('Failed to derive POS wallet address:', error);
        }
      });
    }

    loadIntents();
    setIsLoading(false);
  }, [router]);

  const loadIntents = () => {
    const recent = getRecentIntents(50);
    setIntents(recent);

    // Calculate stats
    const completed = recent.filter(i => i.status === 'completed').length;
    const pending = recent.filter(i => i.status === 'pending').length;
    const expired = recent.filter(i => i.status === 'expired').length;

    setStats({
      total: recent.length,
      completed,
      pending,
      expired,
    });
  };

  const handleCreateIntent = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    setCreatingStatus('Validating...');

    try {
      const credentials = loadCredentials();
      if (!credentials) {
        alert('Credentials not found. Please set up again.');
        router.push('/');
        return;
      }

      const amountNum = parseFloat(amount);
      if (isNaN(amountNum) || amountNum <= 0) {
        alert('Invalid amount');
        setIsCreating(false);
        setCreatingStatus('');
        return;
      }

      const networkConfig = getNetwork(network);
      if (!networkConfig) {
        alert('Invalid network');
        setIsCreating(false);
        setCreatingStatus('');
        return;
      }

      const isErc20 = selectedToken && !isNativeToken(selectedToken);
      const tokenAddress = isErc20 ? selectedToken : undefined;

      console.log('Creating payment intent...');
      console.log('Amount:', amountNum);
      console.log('Network:', network);
      console.log('Is ERC20:', isErc20);
      console.log('Token Address:', tokenAddress);

      setCreatingStatus('Deploying payment contract...');

      let deployment;
      if (isErc20 && tokenAddress) {
        deployment = await deployInvoiceERC20Contract(
          amountNum,
          tokenAddress,
          credentials.merchantAddress,
          credentials.developerAddress || DEFAULT_DEVELOPER_ADDRESS,
          credentials.posPrivateKey,
          network
        );
      } else {
        deployment = await deployInvoiceContract(
          amountNum,
          credentials.merchantAddress,
          credentials.developerAddress || DEFAULT_DEVELOPER_ADDRESS,
          credentials.posPrivateKey,
          network
        );
      }

      setCreatingStatus('Contract deployed! Preparing payment...');

      // Get token info for currency symbol
      const tokens = NETWORK_TOKENS[network];
      const tokenInfo = tokens?.find(t =>
        !tokenAddress ? isNativeToken(t.address) : t.address.toLowerCase() === tokenAddress.toLowerCase()
      );

      const currency = tokenInfo?.symbol || networkConfig.currencySymbol;
      const intentId = generateIntentId();
      const now = Math.floor(Date.now() / 1000);

      const intent: PaymentIntent = {
        intentId,
        amount: amountNum,
        network,
        chainId: networkConfig.chainId,
        currency,
        tokenAddress,
        isErc20: !!isErc20,
        contractAddress: deployment.contractAddress,
        transactionHash: deployment.transactionHash,
        merchantAddress: credentials.merchantAddress,
        developerAddress: deployment.developerAddress,
        createdAt: now,
        expiresAt: now + (15 * 60), // 15 minutes
        status: 'pending',
        notified: false,
      };

      saveIntent(intent);
      setIntents([intent, ...intents]);

      // Reset form
      setAmount('');
      setSelectedToken('');

      setCreatingStatus('Payment ready!');

      // Small delay to show success message
      setTimeout(() => {
        setIsCreating(false);
        setCreatingStatus('');
        // Show payment modal
        setShowPaymentModal(intent);
      }, 500);

      loadIntents();
    } catch (error: any) {
      console.error('Failed to create intent:', error);

      // Show detailed error message
      const errorMessage = error.message || 'Unknown error occurred';

      if (errorMessage.includes('Insufficient funds')) {
        alert(
          '❌ Insufficient Funds\n\n' +
          errorMessage + '\n\n' +
          'Your POS wallet needs some crypto for gas fees.\n' +
          'Add a small amount to continue.'
        );
      } else if (errorMessage.includes('missing revert data') || errorMessage.includes('CALL_EXCEPTION')) {
        alert(
          '❌ Deployment Failed\n\n' +
          errorMessage + '\n\n' +
          'This network might not be working properly.\n' +
          'Try using Polygon Amoy testnet instead (get free MATIC from faucet).'
        );
      } else {
        alert(`❌ Failed to create payment intent:\n\n${errorMessage}`);
      }

      setIsCreating(false);
      setCreatingStatus('');
    }
  };

  const handleLogout = () => {
    if (confirm('Are you sure you want to logout? This will clear your credentials.')) {
      clearCredentials();
      router.push('/');
    }
  };

  const copyToClipboard = (text: string, label: string = 'Text') => {
    navigator.clipboard.writeText(text);
    alert(`${label} copied to clipboard!`);
  };

  const getPaymentUrl = (intentId: string) => {
    return `${window.location.origin}/payment/${intentId}`;
  };

  const getStatusBadge = (intent: PaymentIntent) => {
    const now = Math.floor(Date.now() / 1000);
    const isExpired = now > intent.expiresAt && intent.status === 'pending';
    const status = isExpired ? 'expired' : intent.status;

    const badges = {
      completed: {
        icon: <CheckCircle className="w-5 h-5" />,
        text: 'Completed',
        className: 'bg-gradient-to-r from-green-500 to-green-600 text-white border-2 border-green-400 shadow-lg shadow-green-200 dark:shadow-green-900/50',
      },
      pending: {
        icon: <Clock className="w-5 h-5" />,
        text: 'Pending',
        className: 'bg-gradient-to-r from-amber-500 to-amber-600 text-white border-2 border-amber-400 shadow-lg shadow-amber-200 dark:shadow-amber-900/50',
      },
      expired: {
        icon: <XCircle className="w-5 h-5" />,
        text: 'Expired',
        className: 'bg-gradient-to-r from-red-500 to-red-600 text-white border-2 border-red-400 shadow-lg shadow-red-200 dark:shadow-red-900/50',
      },
    };

    const badge = badges[status] || badges.pending;

    return (
      <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold ${badge.className}`}>
        {badge.icon}
        {badge.text}
      </span>
    );
  };

  const getTimeRemaining = (expiresAt: number) => {
    const now = Math.floor(Date.now() / 1000);
    const remaining = Math.max(0, expiresAt - now);

    if (remaining === 0) return 'Expired';

    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-primary-200 border-t-primary-600 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400 font-medium">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const availableTokens = NETWORK_TOKENS[network] || [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 py-6 md:py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 md:mb-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="p-2 hover:bg-white/50 dark:hover:bg-slate-800/50 rounded-lg transition"
            >
              <ArrowLeft className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </button>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
                Dashboard
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 hidden md:block">
                Manage your payment intents
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSettings(true)}
              className="p-2.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition shadow-sm border border-slate-200 dark:border-slate-700"
            >
              <Settings className="w-5 h-5 text-slate-700 dark:text-slate-300" />
            </button>
            <button
              onClick={handleLogout}
              className="p-2.5 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-xl transition shadow-sm border border-red-200 dark:border-red-800"
            >
              <LogOut className="w-5 h-5 text-red-600 dark:text-red-400" />
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-8">
          {/* Total Payments */}
          <div className="relative bg-gradient-to-br from-blue-500 to-blue-600 dark:from-blue-600 dark:to-blue-700 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] overflow-hidden">
            <div className="absolute inset-0 bg-white/10 backdrop-blur-sm"></div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-3">
                <div className="p-3 bg-white/20 rounded-xl">
                  <Activity className="w-7 h-7 text-white" />
                </div>
              </div>
              <p className="text-4xl font-black text-white mb-1">{stats.total}</p>
              <p className="text-sm font-medium text-blue-100">Total Payments</p>
            </div>
            <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-white/10 rounded-full blur-2xl"></div>
          </div>

          {/* Completed */}
          <div className="relative bg-gradient-to-br from-green-500 to-green-600 dark:from-green-600 dark:to-green-700 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] overflow-hidden">
            <div className="absolute inset-0 bg-white/10 backdrop-blur-sm"></div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-3">
                <div className="p-3 bg-white/20 rounded-xl">
                  <CheckCircle className="w-7 h-7 text-white" />
                </div>
              </div>
              <p className="text-4xl font-black text-white mb-1">{stats.completed}</p>
              <p className="text-sm font-medium text-green-100">Completed</p>
            </div>
            <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-white/10 rounded-full blur-2xl"></div>
          </div>

          {/* Pending */}
          <div className="relative bg-gradient-to-br from-amber-500 to-amber-600 dark:from-amber-600 dark:to-amber-700 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] overflow-hidden">
            <div className="absolute inset-0 bg-white/10 backdrop-blur-sm"></div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-3">
                <div className="p-3 bg-white/20 rounded-xl">
                  <Clock className="w-7 h-7 text-white" />
                </div>
              </div>
              <p className="text-4xl font-black text-white mb-1">{stats.pending}</p>
              <p className="text-sm font-medium text-amber-100">Pending</p>
            </div>
            <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-white/10 rounded-full blur-2xl"></div>
          </div>

          {/* Expired */}
          <div className="relative bg-gradient-to-br from-red-500 to-red-600 dark:from-red-600 dark:to-red-700 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] overflow-hidden">
            <div className="absolute inset-0 bg-white/10 backdrop-blur-sm"></div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-3">
                <div className="p-3 bg-white/20 rounded-xl">
                  <XCircle className="w-7 h-7 text-white" />
                </div>
              </div>
              <p className="text-4xl font-black text-white mb-1">{stats.expired}</p>
              <p className="text-sm font-medium text-red-100">Expired</p>
            </div>
            <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-white/10 rounded-full blur-2xl"></div>
          </div>
        </div>

        <div className="grid lg:grid-cols-5 gap-6">
          {/* Create Payment Form - 2 columns */}
          <div className="lg:col-span-2">
            <div className="relative bg-gradient-to-br from-white to-blue-50 dark:from-slate-800 dark:to-slate-900 rounded-3xl shadow-2xl p-6 md:p-8 border-2 border-primary-100 dark:border-primary-900/30 sticky top-6 overflow-hidden">
              {/* Decorative Elements */}
              <div className="absolute top-0 right-0 w-40 h-40 bg-primary-500/10 rounded-full blur-3xl"></div>
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl"></div>

              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl shadow-lg">
                    <Plus className="w-7 h-7 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white">
                      New Payment
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Create payment request
                    </p>
                  </div>
                </div>

                <form onSubmit={handleCreateIntent} className="space-y-5">
                  {/* Amount */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2.5">
                      Amount *
                    </label>
                    <div className="relative">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg">
                        <DollarSign className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="10.00"
                        className="w-full pl-16 pr-4 py-4 text-lg border-2 border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100 dark:focus:ring-primary-900/50 transition-all shadow-sm hover:shadow-md"
                        required
                      />
                    </div>
                  </div>

                  {/* Network */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2.5">
                      Network *
                    </label>
                    <select
                      value={network}
                      onChange={(e) => {
                        const newNetwork = e.target.value;
                        setNetwork(newNetwork);
                        const newTokens = NETWORK_TOKENS[newNetwork] || [];
                        if (newTokens.length > 0) {
                          setSelectedToken(newTokens[0].address);
                        }
                      }}
                      className="w-full px-4 py-4 text-base border-2 border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:border-primary-500 focus:ring-4 focus:ring-primary-100 dark:focus:ring-primary-900/50 transition-all shadow-sm hover:shadow-md cursor-pointer"
                      required
                    >
                      {listAllNetworks().map((net) => (
                        <option key={net.id} value={net.id}>
                          {net.name} {net.isTestnet ? '(Testnet)' : ''} {isNetworkTested(net.id) ? '✓' : '⚠️'}
                        </option>
                      ))}
                    </select>
                    {isNetworkProblematic(network) && (
                      <div className="mt-3 p-4 bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-300 dark:border-amber-700 rounded-xl">
                        <div className="flex gap-3 items-start">
                          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                          <p className="text-sm text-amber-800 dark:text-amber-200">
                            <strong>Warning:</strong> This network has deployment issues. Use <strong>Polygon Amoy</strong> instead.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Currency */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2.5">
                      Currency *
                    </label>
                    <select
                      value={selectedToken}
                      onChange={(e) => setSelectedToken(e.target.value)}
                      className="w-full px-4 py-4 text-base border-2 border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:border-primary-500 focus:ring-4 focus:ring-primary-100 dark:focus:ring-primary-900/50 transition-all shadow-sm hover:shadow-md cursor-pointer"
                      required
                    >
                      {availableTokens.length === 0 ? (
                        <option value="">No tokens available</option>
                      ) : (
                        availableTokens.map((token) => (
                          <option key={token.address} value={token.address}>
                            {token.symbol} - {token.name}
                          </option>
                        ))
                      )}
                    </select>
                    <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                      <p className="text-xs text-blue-800 dark:text-blue-200 font-medium">
                        {availableTokens.find(t => t.address === selectedToken)?.address.startsWith('0x000')
                          ? '✓ Native currency (instant settlement)'
                          : '✓ ERC20 token (auto-distribution)'}
                      </p>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="w-full bg-gradient-to-r from-primary-600 via-primary-700 to-primary-800 hover:from-primary-700 hover:via-primary-800 hover:to-primary-900 disabled:from-slate-400 disabled:to-slate-500 text-white font-black text-lg py-5 rounded-xl transition-all shadow-xl shadow-primary-300/50 dark:shadow-primary-900/50 disabled:shadow-none transform hover:scale-[1.02] active:scale-[0.98] disabled:scale-100 disabled:cursor-not-allowed"
                  >
                    <span className="flex items-center justify-center gap-3">
                      <Plus className="w-6 h-6" />
                      Create Payment Request
                    </span>
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Recent Intents - 3 columns */}
          <div className="lg:col-span-3">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-6 md:p-8 border-2 border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl shadow-lg">
                  <TrendingUp className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white">
                    Recent Payments
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {intents.length} payment{intents.length !== 1 ? 's' : ''} created
                  </p>
                </div>
              </div>

              <div className="space-y-4 max-h-[700px] overflow-y-auto pr-2">
                {intents.length === 0 ? (
                  <div className="text-center py-16 bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600">
                    <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-600 rounded-2xl flex items-center justify-center">
                      <Activity className="w-10 h-10 text-slate-400 dark:text-slate-500" />
                    </div>
                    <p className="text-lg text-slate-600 dark:text-slate-300 font-bold mb-2">
                      No payments yet
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Create your first payment request to get started
                    </p>
                  </div>
                ) : (
                  intents.map((intent) => {
                    const now = Math.floor(Date.now() / 1000);
                    const isExpired = now > intent.expiresAt && intent.status === 'pending';

                    return (
                      <div
                        key={intent.intentId}
                        className="relative bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-5 hover:border-primary-400 dark:hover:border-primary-600 hover:shadow-xl transition-all duration-300 transform hover:scale-[1.01] overflow-hidden"
                      >
                        {/* Status indicator bar */}
                        <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                          intent.status === 'completed' ? 'bg-gradient-to-b from-green-500 to-green-600' :
                          isExpired ? 'bg-gradient-to-b from-red-500 to-red-600' :
                          'bg-gradient-to-b from-amber-500 to-amber-600'
                        }`}></div>

                        <div className="flex flex-col gap-4">
                          {/* Header */}
                          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-3">
                                {getStatusBadge(intent)}
                                {intent.status === 'pending' && !isExpired && (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 px-3 py-1.5 rounded-full border-2 border-amber-300 dark:border-amber-700">
                                    <Clock className="w-3.5 h-3.5" />
                                    {getTimeRemaining(intent.expiresAt)}
                                  </span>
                                )}
                              </div>

                              <div className="mb-3">
                                <p className="text-4xl font-black text-slate-900 dark:text-white mb-1">
                                  {intent.amount}
                                </p>
                                <p className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                                  {intent.currency}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-sm">
                                <span className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                  <Wallet className="w-4 h-4" />
                                  {getNetwork(intent.network)?.name}
                                </span>
                                <span className="text-slate-400">•</span>
                                <span className="text-slate-600 dark:text-slate-400 font-medium">
                                  {new Date(intent.createdAt * 1000).toLocaleString()}
                                </span>
                              </div>
                            </div>

                            <button
                              onClick={() => setShowPaymentModal(intent)}
                              className="w-full md:w-auto px-8 py-4 bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white font-bold text-base rounded-xl transition-all shadow-lg shadow-primary-200 dark:shadow-primary-900/50 transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                            >
                              <QrCode className="w-6 h-6" />
                              Show Payment
                            </button>
                          </div>

                          {/* Actions */}
                          <div className="flex flex-wrap gap-3 pt-3 border-t-2 border-slate-200 dark:border-slate-700">
                            <a
                              href={`${getNetwork(intent.network)?.explorerUrl}/address/${intent.contractAddress}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-xl transition-all border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                            >
                              <ExternalLink className="w-4 h-4" />
                              View on Explorer
                            </a>

                            <button
                              onClick={() => copyToClipboard(getPaymentUrl(intent.intentId), 'Payment URL')}
                              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-xl transition-all border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                            >
                              <Copy className="w-4 h-4" />
                              Copy Payment Link
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && credentials && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl p-6 md:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-700 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Settings className="w-7 h-7 text-primary-600" />
                Settings
              </h3>
              <button
                onClick={() => setShowSettings(false)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition"
              >
                <X className="w-6 h-6 text-slate-600 dark:text-slate-400" />
              </button>
            </div>

            <div className="space-y-6">
              {/* Merchant Address */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Merchant Address (Receives 99.5%)
                </label>
                <div className="flex gap-2">
                  <code className="flex-1 bg-slate-100 dark:bg-slate-900 px-4 py-3 rounded-xl text-sm font-mono text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 break-all">
                    {credentials.merchantAddress}
                  </code>
                  <button
                    onClick={() => copyToClipboard(credentials.merchantAddress, 'Merchant address')}
                    className="px-4 py-3 bg-primary-100 dark:bg-primary-900/30 hover:bg-primary-200 dark:hover:bg-primary-900/50 text-primary-700 dark:text-primary-400 rounded-xl transition flex-shrink-0"
                  >
                    <Copy className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Developer Address */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Developer Address (Receives 0.5%)
                </label>
                <div className="flex gap-2">
                  <code className="flex-1 bg-slate-100 dark:bg-slate-900 px-4 py-3 rounded-xl text-sm font-mono text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 break-all">
                    {credentials.developerAddress || DEFAULT_DEVELOPER_ADDRESS}
                  </code>
                  <button
                    onClick={() => copyToClipboard(credentials.developerAddress || DEFAULT_DEVELOPER_ADDRESS, 'Developer address')}
                    className="px-4 py-3 bg-primary-100 dark:bg-primary-900/30 hover:bg-primary-200 dark:hover:bg-primary-900/50 text-primary-700 dark:text-primary-400 rounded-xl transition flex-shrink-0"
                  >
                    <Copy className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* POS Private Key */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  POS Private Key (Contract Deployer)
                </label>
                <div className="flex gap-2">
                  <code className="flex-1 bg-slate-100 dark:bg-slate-900 px-4 py-3 rounded-xl text-sm font-mono text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 break-all">
                    {showPrivateKey ? credentials.posPrivateKey : '••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••'}
                  </code>
                  <button
                    onClick={() => setShowPrivateKey(!showPrivateKey)}
                    className="px-4 py-3 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 rounded-xl transition flex-shrink-0"
                  >
                    {showPrivateKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                  <button
                    onClick={() => copyToClipboard(credentials.posPrivateKey, 'Private key')}
                    className="px-4 py-3 bg-primary-100 dark:bg-primary-900/30 hover:bg-primary-200 dark:hover:bg-primary-900/50 text-primary-700 dark:text-primary-400 rounded-xl transition flex-shrink-0"
                  >
                    <Copy className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-2 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Keep this private! Used for deploying contracts and ERC20 distribution.
                </p>
              </div>

              {/* Info */}
              <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-4">
                <h4 className="font-bold text-blue-900 dark:text-blue-100 mb-2">About Credentials</h4>
                <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
                  <li>• <strong>Merchant Address:</strong> Your main wallet that receives 99.5% of payments</li>
                  <li>• <strong>Developer Address:</strong> Receives 0.5% fee from each payment</li>
                  <li>• <strong>POS Private Key:</strong> Only used for deploying contracts, needs small gas amounts</li>
                  <li>• All data is stored locally in your browser (localStorage)</li>
                </ul>
              </div>

              {/* Actions */}
              <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => {
                    setShowSettings(false);
                    setShowGasInfo(true);
                  }}
                  className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-bold py-4 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
                >
                  <Fuel className="w-5 h-5" />
                  POS Gas Info & Funding
                </button>

                <div className="flex gap-3">
                  <button
                    onClick={() => setShowSettings(false)}
                    className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-900 dark:text-white font-semibold py-3 rounded-xl transition"
                  >
                    Close
                  </button>
                  <button
                    onClick={handleLogout}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-xl transition flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-5 h-5" />
                    Logout
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && (
        <PaymentModal
          intent={showPaymentModal}
          onClose={() => setShowPaymentModal(null)}
        />
      )}

      {/* Creating Invoice Modal */}
      {isCreating && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl max-w-md w-full p-8 border-2 border-primary-200 dark:border-primary-800">
            {/* Animated Icon */}
            <div className="relative mb-6">
              <div className="w-24 h-24 mx-auto bg-gradient-to-br from-primary-500 to-primary-600 rounded-full flex items-center justify-center shadow-2xl animate-pulse">
                <Zap className="w-12 h-12 text-white" />
              </div>
              <div className="absolute inset-0 w-24 h-24 mx-auto rounded-full bg-primary-400 opacity-30 blur-2xl animate-pulse"></div>
            </div>

            {/* Status Text */}
            <div className="text-center space-y-4">
              <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                Creating Payment
              </h3>
              <p className="text-lg text-slate-600 dark:text-slate-300 font-medium">
                {creatingStatus}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Please wait, do not close this page...
              </p>
            </div>

            {/* Loading Bar */}
            <div className="mt-8 bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-primary-500 via-primary-600 to-primary-500 animate-pulse" style={{ width: '100%' }}></div>
            </div>

            {/* Progress Steps */}
            <div className="mt-6 space-y-2">
              <div className={`flex items-center gap-3 text-sm ${creatingStatus.includes('Validating') || creatingStatus.includes('Deploying') || creatingStatus.includes('deployed') || creatingStatus.includes('ready') ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400 dark:text-slate-500'}`}>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${creatingStatus.includes('Validating') || creatingStatus.includes('Deploying') || creatingStatus.includes('deployed') || creatingStatus.includes('ready') ? 'border-primary-600 bg-primary-600' : 'border-slate-300'}`}>
                  {(creatingStatus.includes('Deploying') || creatingStatus.includes('deployed') || creatingStatus.includes('ready')) && <CheckCircle className="w-4 h-4 text-white" />}
                </div>
                <span className="font-medium">Validating inputs</span>
              </div>

              <div className={`flex items-center gap-3 text-sm ${creatingStatus.includes('Deploying') || creatingStatus.includes('deployed') || creatingStatus.includes('ready') ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400 dark:text-slate-500'}`}>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${creatingStatus.includes('Deploying') || creatingStatus.includes('deployed') || creatingStatus.includes('ready') ? 'border-primary-600 bg-primary-600' : 'border-slate-300'}`}>
                  {(creatingStatus.includes('deployed') || creatingStatus.includes('ready')) && <CheckCircle className="w-4 h-4 text-white" />}
                </div>
                <span className="font-medium">Deploying contract on blockchain</span>
              </div>

              <div className={`flex items-center gap-3 text-sm ${creatingStatus.includes('ready') ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400 dark:text-slate-500'}`}>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${creatingStatus.includes('ready') ? 'border-primary-600 bg-primary-600' : 'border-slate-300'}`}>
                  {creatingStatus.includes('ready') && <CheckCircle className="w-4 h-4 text-white" />}
                </div>
                <span className="font-medium">Preparing payment page</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POS Gas Info Modal */}
      {showGasInfo && posWalletAddress && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowGasInfo(false)}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl max-w-3xl w-full my-8 border-2 border-blue-200 dark:border-blue-800"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-t-3xl p-6">
              <button
                onClick={() => setShowGasInfo(false)}
                className="absolute top-4 right-4 p-2 hover:bg-white/20 rounded-xl transition"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="flex items-center gap-4 pr-12">
                <div className="p-3 bg-white/20 rounded-2xl">
                  <Fuel className="w-8 h-8" />
                </div>
                <div>
                  <h2 className="text-2xl md:text-3xl font-black mb-1">
                    POS Gas Info & Funding
                  </h2>
                  <p className="text-blue-100 text-sm">
                    Fund your POS wallet to deploy payment contracts
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 md:p-8 space-y-6 max-h-[70vh] overflow-y-auto">
              {/* POS Wallet Address */}
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                  <Wallet className="w-4 h-4" />
                  POS Wallet Address (Gas Payer)
                </label>
                <div className="flex gap-2">
                  <code className="flex-1 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 px-4 py-4 rounded-xl text-sm font-mono text-slate-900 dark:text-white border-2 border-blue-200 dark:border-blue-800 break-all font-bold">
                    {posWalletAddress}
                  </code>
                  <button
                    onClick={() => copyToClipboard(posWalletAddress, 'POS wallet address')}
                    className="px-4 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all shadow-lg flex-shrink-0"
                  >
                    <Copy className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 flex items-start gap-2">
                  <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  This address is derived from your POS private key. Send gas tokens to this address on each network you want to use.
                </p>
              </div>

              {/* Important Notice */}
              <div className="bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-300 dark:border-amber-700 rounded-2xl p-4">
                <div className="flex gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-900 dark:text-amber-200">
                    <p className="font-bold mb-1">Important:</p>
                    <ul className="space-y-1 list-disc list-inside">
                      <li>Each payment requires gas fees to deploy the contract (~$0.01-$0.50 depending on network)</li>
                      <li>Keep small amounts of native tokens in this wallet (0.01-0.1 per network is usually enough)</li>
                      <li>Only send native currency (ETH, MATIC, BNB, etc.) - NOT tokens like USDC or USDT</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Networks List */}
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-600" />
                  Supported Networks
                </h3>

                <div className="space-y-3">
                  {listAllNetworks().map((net) => (
                    <div
                      key={net.id}
                      className="bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl p-4 hover:border-blue-300 dark:hover:border-blue-700 transition-all"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-bold text-slate-900 dark:text-white">
                              {net.name}
                            </h4>
                            {net.isTestnet && (
                              <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-xs font-bold rounded">
                                TESTNET
                              </span>
                            )}
                            {isNetworkTested(net.id) && (
                              <span className="text-green-600 dark:text-green-400 text-sm">✓</span>
                            )}
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                            <strong>Gas Token:</strong> {net.currencySymbol}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-500">
                            <strong>Estimated gas per payment:</strong> ~0.001-0.01 {net.currencySymbol}
                          </p>
                        </div>

                        <div className="flex flex-col gap-2">
                          {net.isTestnet ? (
                            <a
                              href={net.faucetUrl || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                                net.faucetUrl
                                  ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg'
                                  : 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              {net.faucetUrl ? 'Get Free Tokens' : 'No Faucet'}
                            </a>
                          ) : (
                            <a
                              href={net.explorerUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold transition-all shadow-lg flex items-center gap-2"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Buy {net.currencySymbol}
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Tips */}
              <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-4">
                <h4 className="font-bold text-blue-900 dark:text-blue-100 mb-3 flex items-center gap-2">
                  <Info className="w-5 h-5" />
                  Quick Tips
                </h4>
                <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-2">
                  <li>• <strong>For testnets:</strong> Use faucets to get free tokens (click "Get Free Tokens")</li>
                  <li>• <strong>For mainnets:</strong> Transfer from your main wallet or use an exchange</li>
                  <li>• <strong>Recommended starting amount:</strong> 0.05-0.1 of native token per network</li>
                  <li>• <strong>Check balances:</strong> Use block explorer to verify your POS wallet has funds</li>
                  <li>• <strong>Low on gas?</strong> You'll see "Insufficient funds" error when creating payments</li>
                </ul>
              </div>

              {/* Close Button */}
              <button
                onClick={() => setShowGasInfo(false)}
                className="w-full bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-900 dark:text-white font-bold py-4 rounded-xl transition-all"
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
