'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { hasCredentials } from '@/lib/storage/credentials';
import SetupModal from '@/components/SetupModal';

export default function Home() {
  const [showSetup, setShowSetup] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [pin, setPin] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [error, setError] = useState(false);
  const router = useRouter();

  const CORRECT_PIN = '1312';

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

  useEffect(() => {
    if (pin.length === 4) {
      if (pin === CORRECT_PIN) {
        setError(false);
        setIsUnlocked(true);
        setShowSetup(true);
      } else {
        setError(true);
        setTimeout(() => {
          setPin('');
          setError(false);
        }, 500);
      }
    }
  }, [pin]);

  const handleSetupComplete = () => {
    setShowSetup(false);
    router.push('/merchant');
  };

  const handleNumberClick = (num: string) => {
    if (pin.length < 4) {
      setPin(pin + num);
    }
  };

  const handleClear = () => {
    setPin('');
    setError(false);
  };

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-gray-800 border-t-white mx-auto mb-4"></div>
          <p className="text-gray-400 font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  if (isUnlocked) {
    return <SetupModal isOpen={showSetup} onComplete={handleSetupComplete} />;
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <div className="text-center space-y-8 max-w-sm w-full">
        {/* Title */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-2">CrypTap</h1>
          <p className="text-gray-500 text-sm">Enter PIN to continue</p>
        </div>

        {/* PIN Display */}
        <div className="flex justify-center gap-4 mb-8">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center transition-all ${
                error
                  ? 'border-red-500 bg-red-500/10 animate-shake'
                  : pin.length > i
                  ? 'border-white bg-white'
                  : 'border-gray-700 bg-gray-900'
              }`}
            >
              {pin.length > i && (
                <div className={`w-4 h-4 rounded-full ${error ? 'bg-red-500' : 'bg-black'}`}></div>
              )}
            </div>
          ))}
        </div>

        {/* Number Pad */}
        <div className="grid grid-cols-3 gap-4 max-w-xs mx-auto">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              onClick={() => handleNumberClick(num.toString())}
              className="w-20 h-20 rounded-2xl bg-gray-900 border border-gray-800 text-white text-2xl font-semibold hover:bg-gray-800 active:bg-gray-700 transition-colors"
            >
              {num}
            </button>
          ))}
          <button
            onClick={handleClear}
            className="w-20 h-20 rounded-2xl bg-gray-900 border border-gray-800 text-gray-400 text-sm font-semibold hover:bg-gray-800 active:bg-gray-700 transition-colors"
          >
            Clear
          </button>
          <button
            onClick={() => handleNumberClick('0')}
            className="w-20 h-20 rounded-2xl bg-gray-900 border border-gray-800 text-white text-2xl font-semibold hover:bg-gray-800 active:bg-gray-700 transition-colors"
          >
            0
          </button>
          <div className="w-20 h-20"></div>
        </div>

        {/* Error Message */}
        {error && (
          <p className="text-red-500 text-sm animate-pulse">Incorrect PIN</p>
        )}
      </div>

      <style jsx>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-10px); }
          75% { transform: translateX(10px); }
        }
        .animate-shake {
          animation: shake 0.3s ease-in-out;
        }
      `}</style>
    </div>
  );
}