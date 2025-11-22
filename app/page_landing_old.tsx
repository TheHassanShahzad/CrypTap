'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { hasCredentials } from '@/lib/storage/credentials';
import SetupModal from '@/components/SetupModal';
import { ArrowRight, Zap, Shield, Globe, CreditCard, Lock, TrendingUp, CheckCircle, Smartphone, Wallet, QrCode, Activity } from 'lucide-react';

export default function Home() {
  const [showSetup, setShowSetup] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Check if credentials exist
    const hasConfig = hasCredentials();
    if (hasConfig) {
      // Redirect to merchant dashboard
      router.push('/merchant');
    } else {
      setIsChecking(false);
    }
  }, [router]);

  const handleSetupComplete = () => {
    setShowSetup(false);
    router.push('/merchant');
  };

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-primary-200 border-t-primary-600 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400 font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  const features = [
    {
      icon: <Globe className="w-6 h-6" />,
      title: "Multi-Network Support",
      description: "Accept payments on Ethereum, Polygon, BSC, Arbitrum, Optimism, Avalanche, and 10+ EVM networks"
    },
    {
      icon: <Shield className="w-6 h-6" />,
      title: "100% Client-Side",
      description: "No backend servers, no databases. Everything runs in your browser with complete privacy"
    },
    {
      icon: <Smartphone className="w-6 h-6" />,
      title: "Mobile POS Ready",
      description: "Optimized for tablets and phones. Perfect for retail, restaurants, and events"
    },
    {
      icon: <Zap className="w-6 h-6" />,
      title: "Instant Settlement",
      description: "Native currency payments auto-forward instantly. ERC20 tokens auto-distribute"
    },
    {
      icon: <QrCode className="w-6 h-6" />,
      title: "Smart QR Codes",
      description: "Dynamic QR codes with wallet deep-links for MetaMask, Trust Wallet, Rainbow, and more"
    },
    {
      icon: <Lock className="w-6 h-6" />,
      title: "Self-Custodial",
      description: "Your keys, your crypto. Private keys never leave your device"
    }
  ];

  const stats = [
    { value: "10+", label: "EVM Networks" },
    { value: "0.5%", label: "Platform Fee" },
    { value: "15min", label: "Payment Window" },
    { value: "100%", label: "Client-Side" }
  ];

  return (
    <>
      <SetupModal isOpen={showSetup} onComplete={handleSetupComplete} />

      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
        {/* Hero Section */}
        <div className="relative overflow-hidden">
          {/* Background Pattern */}
          <div className="absolute inset-0 bg-grid-pattern opacity-5"></div>

          <div className="max-w-7xl mx-auto px-4 py-16 md:py-24 relative">
            <div className="text-center space-y-8 mb-16">
              {/* Logo */}
              <div className="inline-block">
                <div className="relative">
                  <div className="w-24 h-24 bg-gradient-to-br from-primary-500 via-primary-600 to-primary-700 rounded-3xl flex items-center justify-center shadow-2xl mx-auto mb-6 transform hover:scale-110 transition-transform duration-300">
                    <Zap className="w-12 h-12 text-white" />
                  </div>
                  <div className="absolute inset-0 w-24 h-24 mx-auto rounded-3xl bg-primary-400 opacity-20 blur-xl animate-pulse"></div>
                </div>
              </div>

              {/* Headline */}
              <div className="space-y-4">
                <h1 className="text-5xl md:text-7xl font-black text-slate-900 dark:text-white leading-tight">
                  <span className="bg-gradient-to-r from-primary-600 to-indigo-600 bg-clip-text text-transparent">
                    CrypTap
                  </span>
                </h1>
                <p className="text-xl md:text-2xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto leading-relaxed">
                  Accept cryptocurrency payments on 10+ blockchain networks. Fully client-side. Zero backend. Built for mobile POS systems.
                </p>
              </div>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-6">
                <button
                  onClick={() => setShowSetup(true)}
                  className="group bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white font-bold px-10 py-5 rounded-2xl transition-all shadow-xl shadow-primary-200 dark:shadow-primary-900/50 hover:shadow-2xl transform hover:-translate-y-1 active:translate-y-0 inline-flex items-center gap-3 text-lg"
                >
                  Get Started Free
                  <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
                </button>
                <button
                  onClick={() => router.push('/merchant')}
                  className="bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-semibold px-10 py-5 rounded-2xl transition-all shadow-lg border-2 border-slate-200 dark:border-slate-700 inline-flex items-center gap-2 text-lg"
                >
                  <Activity className="w-5 h-5" />
                  View Dashboard
                </button>
              </div>

              {/* Trust Indicators */}
              <div className="flex items-center justify-center gap-6 pt-8 text-sm text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span>Open Source</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span>No KYC</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span>Self-Custodial</span>
                </div>
              </div>
            </div>

            {/* Stats Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-5xl mx-auto mb-16">
              {stats.map((stat, i) => (
                <div key={i} className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl p-6 text-center border border-slate-200 dark:border-slate-700 shadow-lg hover:shadow-xl transition-shadow">
                  <div className="text-4xl font-black bg-gradient-to-r from-primary-600 to-indigo-600 bg-clip-text text-transparent mb-2">
                    {stat.value}
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-400 font-medium">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Features Grid */}
            <div className="max-w-6xl mx-auto">
              <div className="text-center mb-12">
                <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-4">
                  Everything You Need for Crypto Payments
                </h2>
                <p className="text-lg text-slate-600 dark:text-slate-400">
                  Professional-grade payment processing without the complexity
                </p>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {features.map((feature, i) => (
                  <div
                    key={i}
                    className="group bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-lg hover:shadow-2xl hover:border-primary-300 dark:hover:border-primary-700 transition-all duration-300 hover:-translate-y-1"
                  >
                    <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-xl flex items-center justify-center text-primary-600 dark:text-primary-400 mb-4 group-hover:scale-110 transition-transform">
                      {feature.icon}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* How It Works */}
            <div className="max-w-4xl mx-auto mt-24">
              <div className="text-center mb-12">
                <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-4">
                  How It Works
                </h2>
                <p className="text-lg text-slate-600 dark:text-slate-400">
                  Start accepting crypto in minutes
                </p>
              </div>

              <div className="space-y-6">
                {[
                  {
                    step: "1",
                    title: "Setup Your Wallet",
                    description: "Connect your merchant wallet and POS deployer key. Takes 30 seconds.",
                    icon: <Wallet className="w-6 h-6" />
                  },
                  {
                    step: "2",
                    title: "Create Payment Request",
                    description: "Enter amount, select network and token. Payment contract deploys instantly.",
                    icon: <CreditCard className="w-6 h-6" />
                  },
                  {
                    step: "3",
                    title: "Customer Pays",
                    description: "Show QR code or share link. Customer scans and pays with their wallet.",
                    icon: <QrCode className="w-6 h-6" />
                  },
                  {
                    step: "4",
                    title: "Instant Settlement",
                    description: "Funds auto-forward to your wallet. 99.5% to you, 0.5% platform fee.",
                    icon: <TrendingUp className="w-6 h-6" />
                  }
                ].map((item, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-6 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-lg hover:shadow-xl transition-all duration-300"
                  >
                    <div className="flex-shrink-0">
                      <div className="w-14 h-14 bg-gradient-to-br from-primary-500 to-primary-600 text-white rounded-2xl flex items-center justify-center font-bold text-xl shadow-lg">
                        {item.step}
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/30 rounded-lg flex items-center justify-center text-primary-600 dark:text-primary-400">
                          {item.icon}
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Final CTA */}
            <div className="max-w-4xl mx-auto mt-24 text-center">
              <div className="bg-gradient-to-br from-primary-600 via-primary-700 to-indigo-700 rounded-3xl p-12 shadow-2xl">
                <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                  Ready to Accept Crypto Payments?
                </h2>
                <p className="text-xl text-primary-100 mb-8 max-w-2xl mx-auto">
                  Join merchants using blockchain technology for fast, secure, and low-cost payments
                </p>
                <button
                  onClick={() => setShowSetup(true)}
                  className="bg-white hover:bg-slate-100 text-primary-700 font-bold px-12 py-5 rounded-2xl transition-all shadow-xl hover:shadow-2xl transform hover:-translate-y-1 active:translate-y-0 inline-flex items-center gap-3 text-lg"
                >
                  Get Started Now
                  <ArrowRight className="w-6 h-6" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm mt-24">
          <div className="max-w-7xl mx-auto px-4 py-12">
            <div className="grid md:grid-cols-4 gap-8 mb-8">
              {/* Brand */}
              <div className="md:col-span-2">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-gradient-to-br from-primary-600 to-primary-700 rounded-xl flex items-center justify-center">
                    <Zap className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-xl font-bold text-slate-900 dark:text-white">
                    CrypTap
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mb-4">
                  A fully client-side blockchain payment system for accepting cryptocurrency on 10+ EVM networks. Built for POS systems, optimized for mobile.
                </p>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-500">
                  <Lock className="w-4 h-4" />
                  <span>Your keys never leave your device</span>
                </div>
              </div>

              {/* Links */}
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-4">Features</h4>
                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                  <li>Multi-Network Support</li>
                  <li>Mobile POS Ready</li>
                  <li>Smart QR Codes</li>
                  <li>Auto-Distribution</li>
                  <li>Self-Custodial</li>
                </ul>
              </div>

              {/* Info */}
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-4">Information</h4>
                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                  <li>Platform Fee: 0.5%</li>
                  <li>Open Source</li>
                  <li>No KYC Required</li>
                  <li>Client-Side Only</li>
                  <li>15min Payment Window</li>
                </ul>
              </div>
            </div>

            {/* Bottom Bar */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                © 2025 CrypTap. Client-side cryptocurrency payment processing.
              </p>
              <div className="flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  All Systems Operational
                </span>
              </div>
            </div>
          </div>
        </footer>
      </div>

      <style jsx>{`
        .bg-grid-pattern {
          background-image:
            linear-gradient(to right, rgb(226 232 240 / 0.5) 1px, transparent 1px),
            linear-gradient(to bottom, rgb(226 232 240 / 0.5) 1px, transparent 1px);
          background-size: 64px 64px;
        }
      `}</style>
    </>
  );
}
