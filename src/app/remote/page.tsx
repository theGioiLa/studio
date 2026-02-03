'use client';

import { useEffect, Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { 
  useFirestore, 
  useDoc, 
  useCollection,
  useMemoFirebase, 
  updateDocumentNonBlocking,
  useAuth,
  useUser,
  initiateAnonymousSignIn
} from '@/firebase';
import { doc, collection } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { Trophy, RefreshCw } from 'lucide-react';

function RemoteContent() {
  const searchParams = useSearchParams();
  const vipName = searchParams.get('vipName') || 'Guest';
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();

  // Ensure user is signed in anonymously for write permissions
  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  
  const { data: gameState } = useDoc(gameStateRef);
  const { data: employees } = useCollection(employeesRef);

  // Find winner info from employees list
  const winnerInfo = useMemo(() => {
    if (!gameState?.currentWinnerId || !employees) return null;
    return employees.find(e => e.id === gameState.currentWinnerId);
  }, [gameState?.currentWinnerId, employees]);

  useEffect(() => {
    if (!user) return;
    // Notify Main Display that VIP is connected
    updateDocumentNonBlocking(gameStateRef, {
      activeVip: vipName,
      lastVipConnection: Date.now()
    });
  }, [vipName, gameStateRef, user]);

  const handleSpin = () => {
    if (gameState?.isSpinning || !user) return;
    
    // Haptic feedback on mobile
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(200);
    }

    // Trigger spin state immediately
    updateDocumentNonBlocking(gameStateRef, {
      isSpinning: true,
      triggerBy: vipName,
      lastUpdate: Date.now(),
      currentWinnerId: '' // Reset winner for new spin
    });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-between p-6 overflow-hidden">
      <div className="text-center w-full pt-8">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="inline-block px-4 py-1 rounded-full bg-primary/10 border border-primary/20 mb-4">
            <span className="text-primary font-black uppercase tracking-widest text-[10px]">VIP Controller</span>
          </div>
          <h1 className="text-3xl font-black text-white italic uppercase tracking-tighter">Welcome, {vipName}!</h1>
        </motion.div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm">
        <AnimatePresence mode="wait">
          {gameState?.isSpinning ? (
            // SPINNING STATE
            <motion.div
              key="spinning-state"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="flex flex-col items-center text-center"
            >
              <div className="relative mb-8">
                <div className="w-48 h-48 rounded-full border-8 border-primary/20 border-t-primary animate-spin shadow-[0_0_50px_rgba(237,0,140,0.3)]" />
                <div className="absolute inset-0 flex items-center justify-center">
                   <div className="w-32 h-32 rounded-full bg-primary/5 animate-pulse" />
                </div>
              </div>
              <div className="text-primary text-4xl font-black italic uppercase tracking-tighter animate-bounce">Spinning...</div>
              <p className="text-muted-foreground mt-4 text-xs font-bold tracking-[0.3em] uppercase opacity-60">Wait for the result</p>
            </motion.div>
          ) : winnerInfo ? (
            // WINNER REVEALED STATE
            <motion.div
              key="winner-revealed"
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full bg-card/40 border border-primary/30 rounded-[2.5rem] p-8 backdrop-blur-3xl flex flex-col items-center text-center shadow-[0_0_80px_rgba(237,0,140,0.2)]"
            >
              <div className="w-24 h-24 bg-secondary rounded-full flex items-center justify-center -mt-20 mb-6 shadow-2xl border-4 border-background">
                <Trophy className="w-12 h-12 text-background" />
              </div>
              
              <div className="relative w-40 h-40 rounded-3xl overflow-hidden border-4 border-primary/50 mb-6 shadow-xl">
                <Image 
                  src={winnerInfo.imageUrl} 
                  alt={winnerInfo.name} 
                  fill 
                  className="object-cover" 
                />
              </div>

              <div className="mb-8">
                <h2 className="text-primary font-black text-[10px] uppercase tracking-[0.4em] mb-2">WINNER</h2>
                <h1 className="text-3xl font-black text-white italic uppercase tracking-tight leading-none mb-2">{winnerInfo.name}</h1>
                <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest">{winnerInfo.title}</p>
              </div>

              <button
                onClick={handleSpin}
                className="w-full bg-primary hover:bg-primary/90 text-white font-black py-5 rounded-2xl flex items-center justify-center gap-3 transition-all active:scale-95 shadow-lg glow-pink"
              >
                <RefreshCw className="w-6 h-6" />
                <span className="italic uppercase tracking-widest">SPIN AGAIN</span>
              </button>
            </motion.div>
          ) : (
            // READY TO SPIN STATE
            <motion.div
              key="spin-button"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 1.2, opacity: 0 }}
            >
              <button
                onClick={handleSpin}
                disabled={!user}
                className="w-64 h-64 rounded-full bg-primary flex flex-col items-center justify-center text-white font-black text-5xl shadow-[0_0_70px_rgba(237,0,140,0.6)] active:scale-90 transition-all relative group disabled:opacity-50"
              >
                <div className="absolute inset-0 rounded-full border-8 border-white/20 animate-[ping_3s_infinite] group-active:animate-none" />
                <span className="tracking-tighter italic">SPIN</span>
                <span className="text-[10px] uppercase tracking-[0.4em] font-bold opacity-70 mt-4">TAP TO START</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="w-full text-center pb-8">
        <p className="text-[10px] text-muted-foreground uppercase tracking-[0.4em] font-bold opacity-30">
          MytelPay Year End Gala 2025
        </p>
      </div>
    </div>
  );
}

export default function RemotePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex flex-col items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-6" />
      <div className="text-primary font-black tracking-[0.3em] text-[10px] uppercase animate-pulse">LOADING...</div>
    </div>}>
      <RemoteContent />
    </Suspense>
  );
}
