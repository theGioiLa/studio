
'use client';

import { useEffect, Suspense, useMemo, useState, useRef } from 'react';
import Link from 'next/link';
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
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, ArrowLeft, Lock, Key, CheckCircle2, Crown, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function RemoteContent() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const [vipIdInput, setVipIdInput] = useState('');
  const [loggedInVip, setLoggedInVip] = useState<{ id: string; name: string; role: string; isSuperAdmin: boolean } | null>(null);
  const [loginError, setLoginError] = useState('');
  const [isOptimisticSpinning, setIsOptimisticSpinning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const prizesRef = useMemoFirebase(() => collection(db, 'prizes'), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'desc')), [db]);
  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  
  const { data: employees } = useCollection(employeesRef);
  const { data: prizes } = useCollection<{quantity: number}>(prizesRef);
  const { data: allWinners } = useCollection(winnersQuery);
  const { data: gameState } = useDoc(gameStateRef);

  const totalWinnersCount = allWinners?.length || 0;
  const totalAwardCapacity = useMemo(() => prizes?.reduce((acc, p) => acc + (p.quantity || 0), 0) || 0, [prizes]);
  const isGalaComplete = totalAwardCapacity > 0 && totalWinnersCount >= totalAwardCapacity;

  // Robust state synchronization.
  useEffect(() => {
    // Controller is locked if any game activity is happening
    const isActuallyActive = gameState?.isSpinning || !!gameState?.currentWinnerId || gameState?.showResult;
    
    // Reset optimistic state if the backend says we're idle
    if (!isActuallyActive) {
      setIsOptimisticSpinning(false);
    } else {
      setIsOptimisticSpinning(true);
    }
  }, [gameState?.isSpinning, gameState?.currentWinnerId, gameState?.showResult]);

  const isSpinDisabled = 
    isGalaComplete || 
    isOptimisticSpinning || 
    isUserLoading;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const found = (employees as any[])?.find(e => e.id.toLowerCase() === vipIdInput.toLowerCase());
    if (found) {
      setLoggedInVip({ id: found.id, name: found.name, role: found.role, isSuperAdmin: found.role === 'Super Admin' });
      setLoginError('');
    } else {
      setLoginError('Invalid Employee ID.');
    }
  };

  const handleSpin = () => {
    if (isSpinDisabled || !loggedInVip) return;
    
    // Immediate feedback pattern
    setIsOptimisticSpinning(true);
    if (navigator.vibrate) navigator.vibrate(200);
  
    updateDocumentNonBlocking(gameStateRef, {
      isSpinning: true,
      showResult: false,
      triggerBy: loggedInVip.name,
      lastUpdate: Date.now(),
      currentWinnerId: '',
    });
  };

  const handleInputFocus = () => {
    setTimeout(() => {
      inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
  };

  if (!loggedInVip) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center overflow-y-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm py-12">
          <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mb-8 border-2 border-primary/20 mx-auto shadow-[0_0_30px_rgba(237,0,140,0.2)]">
            <Lock className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-4xl font-black text-white italic uppercase tracking-tighter mb-2">VIP Remote</h1>
          <p className="text-muted-foreground text-xs uppercase tracking-widest mb-10 font-bold opacity-60">Authorize Your Controller</p>
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-primary/40" />
              <Input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="Official ID"
                value={vipIdInput}
                onChange={(e) => setVipIdInput(e.target.value.replace(/[^0-9]/g, ''))}
                onFocus={handleInputFocus}
                className="bg-white/5 border-white/10 h-16 pl-14 text-xl font-bold rounded-2xl focus:ring-primary"
              />
            </div>
            {loginError && <div className="text-destructive text-xs font-black uppercase tracking-widest bg-destructive/10 py-3 rounded-xl">{loginError}</div>}
            <Button type="submit" className="w-full h-16 text-xl font-black bg-primary glow-pink uppercase italic tracking-widest rounded-2xl">Connect Device</Button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center p-6 relative overflow-hidden">
      <div className="absolute top-8 left-8 z-50">
        <Link href="/">
          <Button variant="ghost" size="sm" className="text-white/40 hover:text-white uppercase text-[10px] font-black tracking-widest gap-2 bg-white/5 rounded-full px-4 h-10">
            <ArrowLeft className="w-4 h-4" /> Exit
          </Button>
        </Link>
      </div>

      <div className="text-center w-full mt-24 mb-12 flex flex-col items-center relative z-10">
        <div className="inline-flex items-center gap-3 px-6 py-2 rounded-full bg-secondary/10 border border-secondary/30 mb-6 shadow-[0_0_20px_rgba(255,215,0,0.1)]">
          <Crown className="w-4 h-4 text-secondary" />
          <span className="text-secondary font-black uppercase tracking-widest text-[11px]">{loggedInVip.role}</span>
        </div>
        <h1 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-tight">Gala Control<br /><span className="text-primary">{loggedInVip.name}</span></h1>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-md relative z-10">
        <AnimatePresence mode="wait">
          {isGalaComplete ? (
            <motion.div key="complete" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center p-12 bg-card/60 backdrop-blur-2xl rounded-[4rem] border-2 border-secondary/40 flex flex-col items-center shadow-2xl w-full">
              <CheckCircle2 className="w-24 h-24 text-secondary mb-8 drop-shadow-[0_0_20px_rgba(255,215,0,0.5)]" />
              <h2 className="text-3xl font-black text-white italic uppercase mb-3 text-center">Ceremony Over</h2>
              <p className="text-muted-foreground text-[10px] font-bold uppercase tracking-[0.3em] opacity-60 text-center">All awards have been successfully presented</p>
            </motion.div>
          ) : isOptimisticSpinning ? (
            <motion.div key="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center text-center w-full">
              <div className="relative w-64 h-64 flex items-center justify-center mb-10">
                <Loader2 className="w-full h-full text-primary animate-spin opacity-20" />
                <div className="absolute inset-0 border-8 border-primary border-t-transparent rounded-full animate-spin" />
                <div className="absolute inset-4 border-4 border-secondary/40 border-b-transparent rounded-full animate-[spin_3s_linear_infinite]" />
                <Sparkles className="absolute w-20 h-20 text-secondary animate-pulse" />
              </div>
              <div className="space-y-4 w-full flex flex-col items-center">
                <div className="text-primary text-5xl font-black italic uppercase animate-pulse drop-shadow-[0_0_20px_rgba(237,0,140,0.6)] text-center">
                  {gameState?.showResult ? 'Winner Found!' : (gameState?.currentWinnerId ? 'Calculating...' : 'Spinning...')}
                </div>
                <div className="px-8 py-2 bg-white/5 rounded-full inline-block">
                  <p className="text-[10px] text-muted-foreground uppercase font-black tracking-[0.5em] text-center">Controller Locked</p>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.button
              key="spin"
              onClick={handleSpin}
              disabled={isSpinDisabled}
              whileTap={{ scale: 0.9 }}
              className="w-72 h-72 rounded-full bg-primary flex flex-col items-center justify-center text-white font-black shadow-[0_0_60px_rgba(237,0,140,0.5)] transition-all disabled:opacity-30 relative group"
            >
              <div className="absolute inset-[-15px] rounded-full border-2 border-primary/20 animate-ping" />
              <div className="absolute inset-[-30px] rounded-full border border-primary/10 animate-[ping_3s_infinite]" />
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/20 to-transparent opacity-50" />
              <span className="text-6xl italic tracking-tighter drop-shadow-lg group-active:scale-95 transition-transform text-center">SPIN</span>
              <span className="text-[11px] uppercase tracking-[0.4em] mt-6 opacity-60 font-black text-center">Release Signal</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-auto py-12 text-center flex flex-col items-center z-10 w-full justify-center">
         <div className="flex items-center gap-3 px-6 py-3 bg-white/5 rounded-full border border-white/10 backdrop-blur-xl">
            <div className={`w-3 h-3 rounded-full shadow-[0_0_10px_currentColor] ${gameState ? 'bg-green-500 text-green-500 animate-pulse' : 'bg-red-500 text-red-500'}`} />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">Gala Uplink: {gameState ? 'ACTIVE' : 'OFFLINE'}</span>
         </div>
         <p className="text-[8px] text-white/20 uppercase font-black tracking-[0.3em] mt-6 italic text-center">MytelPay 2025 • Year-End Review</p>
      </div>

      {/* Background Decor */}
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-primary/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-secondary/5 rounded-full blur-[120px] pointer-events-none" />
    </div>
  );
}

export default function RemotePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center text-primary font-black animate-pulse uppercase tracking-[0.5em]">Syncing Controller...</div>}>
      <RemoteContent />
    </Suspense>
  );
}
