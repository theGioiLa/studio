'use client';

import { useEffect, Suspense, useMemo, useState } from 'react';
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
import { Trophy, ArrowLeft, Lock, Key, CheckCircle2, Crown, Loader2 } from 'lucide-react';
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

  // Sync optimistic state with actual Firestore state
  useEffect(() => {
    if (gameState?.isSpinning) {
      setIsOptimisticSpinning(true);
    } else if (!gameState?.isSpinning && !gameState?.currentWinnerId) {
      setIsOptimisticSpinning(false);
    }
  }, [gameState?.isSpinning, gameState?.currentWinnerId]);

  const isSpinDisabled = 
    isGalaComplete || 
    isOptimisticSpinning || 
    gameState?.showResult || 
    !!gameState?.currentWinnerId;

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
    
    // Immediate feedback
    setIsOptimisticSpinning(true);
    navigator.vibrate?.(200);
  
    updateDocumentNonBlocking(gameStateRef, {
      isSpinning: true,
      showResult: false,
      triggerBy: loggedInVip.name,
      lastUpdate: Date.now(),
      currentWinnerId: '',
    });
  };

  if (!loggedInVip) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm flex flex-col items-center">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-8 border border-primary/20">
            <Lock className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-black text-white italic uppercase tracking-tighter mb-2">Gala Remote</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mb-8">Login to Control Ceremony</p>
          <form onSubmit={handleLogin} className="space-y-4 w-full">
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/40" />
              <Input
                placeholder="Enter Official ID"
                value={vipIdInput}
                onChange={(e) => setVipIdInput(e.target.value)}
                className="bg-white/5 border-white/10 h-14 pl-12 text-lg font-bold"
              />
            </div>
            {loginError && <div className="text-destructive text-xs font-bold uppercase tracking-widest">{loginError}</div>}
            <Button type="submit" className="w-full h-14 text-lg font-black bg-primary glow-pink uppercase italic tracking-widest">Authorize Device</Button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center p-6 relative">
      <div className="absolute top-6 left-6 z-50">
        <Link href="/">
          <Button variant="ghost" size="sm" className="text-white/40 hover:text-white uppercase text-[10px] font-black tracking-widest gap-2">
            <ArrowLeft className="w-3 h-3" /> Back
          </Button>
        </Link>
      </div>

      <div className="text-center w-full mt-20 mb-12 flex flex-col items-center">
        <div className="inline-block px-4 py-1 rounded-full bg-primary/10 border border-primary/20 mb-4">
          <span className="text-primary font-black uppercase tracking-widest text-[10px] flex items-center gap-2"><Crown className="w-3 h-3" /> {loggedInVip.role}</span>
        </div>
        <h1 className="text-3xl font-black text-white italic uppercase tracking-tighter">Welcome, {loggedInVip.name}</h1>
        <p className="mt-2 text-[10px] text-muted-foreground uppercase font-black tracking-[0.3em]">Device Synchronized</p>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-md">
        <AnimatePresence mode="wait">
          {isGalaComplete ? (
            <motion.div key="complete" initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="text-center p-12 bg-card/40 rounded-[3rem] border border-secondary/30 flex flex-col items-center">
              <CheckCircle2 className="w-20 h-20 text-secondary mb-6" />
              <h2 className="text-3xl font-black text-white italic uppercase mb-2">Gala Complete</h2>
              <p className="text-muted-foreground text-[10px] font-bold uppercase tracking-[0.2em]">All awards have been presented</p>
            </motion.div>
          ) : isOptimisticSpinning || gameState?.showResult ? (
            <motion.div key="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center text-center">
              <div className="relative w-48 h-48 flex items-center justify-center mb-8">
                <Loader2 className="w-full h-full text-primary animate-spin opacity-20" />
                <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                <Trophy className="absolute w-16 h-16 text-secondary animate-pulse" />
              </div>
              <div className="space-y-3 flex flex-col items-center">
                <div className="text-primary text-4xl font-black italic uppercase animate-pulse">
                  {gameState?.showResult ? 'Winner Found!' : 'Spinning...'}
                </div>
                <p className="text-[10px] text-muted-foreground uppercase font-black tracking-[0.4em]">Controller Locked</p>
              </div>
            </motion.div>
          ) : (
            <motion.button
              key="spin"
              onClick={handleSpin}
              disabled={isSpinDisabled}
              whileTap={{ scale: 0.9 }}
              className="w-64 h-64 rounded-full bg-primary flex flex-col items-center justify-center text-white font-black shadow-glow transition-all disabled:opacity-50 relative"
            >
              <div className="absolute inset-0 rounded-full border-4 border-white/20 animate-ping opacity-20" />
              <span className="text-5xl italic tracking-tighter">SPIN</span>
              <span className="text-[10px] uppercase tracking-[0.3em] mt-4 opacity-60">Ready to start</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-auto py-8 text-center flex flex-col items-center">
         <div className="flex items-center gap-2 px-4 py-2 bg-white/5 rounded-full border border-white/10">
            <div className={`w-2 h-2 rounded-full ${gameState ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
            <span className="text-[8px] font-black uppercase tracking-widest text-white/40">Real-time Connection: {gameState ? 'ACTIVE' : 'OFFLINE'}</span>
         </div>
      </div>
    </div>
  );
}

export default function RemotePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center">Initializing Remote...</div>}>
      <RemoteContent />
    </Suspense>
  );
}
