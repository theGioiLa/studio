
'use client';

import { useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { 
  useFirestore, 
  useDoc, 
  useMemoFirebase, 
  updateDocumentNonBlocking,
  useAuth,
  useUser,
  initiateAnonymousSignIn
} from '@/firebase';
import { doc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';

function RemoteContent() {
  const searchParams = useSearchParams();
  const vipName = searchParams.get('vipName') || 'Guest';
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();

  // Ensure user is signed in anonymously to allow writes
  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const { data: gameState } = useDoc(gameStateRef);

  useEffect(() => {
    if (!user) return;
    // Announce connection to the main display
    updateDocumentNonBlocking(gameStateRef, {
      activeVip: vipName,
      lastVipConnection: Date.now()
    });
  }, [vipName, gameStateRef, user]);

  const handleSpin = () => {
    if (gameState?.isSpinning || !user) return;
    
    // Haptic feedback
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(200);
    }

    updateDocumentNonBlocking(gameStateRef, {
      isSpinning: true,
      triggerBy: vipName,
      lastUpdate: Date.now(),
      currentWinnerId: '' // Reset winner for the new spin
    });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-between p-8 galaxy-gradient">
      <div className="text-center w-full pt-10">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h2 className="text-primary font-black uppercase tracking-widest text-xs mb-2">VIP Controller</h2>
          <h1 className="text-3xl font-bold">Welcome, {vipName}!</h1>
        </motion.div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full">
        <AnimatePresence mode="wait">
          {!gameState?.isSpinning ? (
            <motion.div
              key="spin-button"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 1.2, opacity: 0 }}
            >
              <button
                onClick={handleSpin}
                disabled={!user}
                className="w-64 h-64 rounded-full bg-primary flex flex-col items-center justify-center text-white font-black text-5xl shadow-[0_0_50px_rgba(237,0,140,0.5)] active:scale-95 transition-transform relative group disabled:opacity-50"
              >
                <div className="absolute inset-0 rounded-full border-8 border-white/20 animate-ping group-active:animate-none" />
                <span className="tracking-tighter italic">SPIN</span>
                <span className="text-xs uppercase tracking-[0.3em] font-medium opacity-70 mt-2">TAP TO START</span>
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="spinning-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <div className="w-64 h-64 rounded-full border-8 border-secondary/30 border-t-secondary animate-spin mb-8" />
              <div className="text-secondary text-2xl font-black italic uppercase animate-pulse">Good Luck!</div>
              <p className="text-muted-foreground mt-4 text-sm tracking-widest">Watching the main screen...</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="w-full text-center pb-10">
        <p className="text-xs text-muted-foreground uppercase tracking-widest">
          MytelPay Gala Event 2025
        </p>
      </div>
    </div>
  );
}

export default function RemotePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center text-primary font-bold">LOADING REMOTE...</div>}>
      <RemoteContent />
    </Suspense>
  );
}
