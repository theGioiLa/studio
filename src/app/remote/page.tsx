
'use client';

import { useEffect, Suspense, useMemo, useState, useRef } from 'react';
import Link from 'next/link';
import { 
  useFirestore, 
  useDoc, 
  useCollection,
  useMemoFirebase, 
  updateDocumentNonBlocking,
  setDocumentNonBlocking,
  useAuth,
  useUser,
  initiateAnonymousSignIn
} from '@/firebase';
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { Trophy, RefreshCw, ArrowLeft, Lock, Key, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { employees as rawEmployees } from '../display/employees';

// Dynamically generate authorized VIP list from employees.js
const AUTHORIZED_VIPS = rawEmployees
  .filter(e => e.role !== 'Normal')
  .map(e => ({
    id: (e.id || e.name.toLowerCase().replace(/[^a-z0-9]/g, '')).toString(),
    name: e.name,
    role: e.role === 'VVIP' ? 'admin' : 'vip'
  }));

const GLOBAL_WINNER_LIMIT = 15;
const VIP_SPIN_LIMIT = 2;

function RemoteContent() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const [vipIdInput, setVipIdInput] = useState('');
  const [loggedInVip, setLoggedInVip] = useState<{ id: string; name: string; role: string } | null>(null);
  const [loginError, setLoginError] = useState('');

  // Ensure user is signed in anonymously
  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'desc')), [db]);
  const vipUsageRef = useMemoFirebase(() => loggedInVip ? doc(db, 'vipUsage', loggedInVip.id) : null, [db, loggedInVip]);
  
  const { data: gameState } = useDoc(gameStateRef);
  const { data: employees } = useCollection(employeesRef);
  const { data: allWinners } = useCollection(winnersQuery);
  const { data: vipUsage } = useDoc(vipUsageRef);

  const totalWinnersCount = allWinners?.length || 0;
  const currentVipSpins = vipUsage?.spinCount || 0;
  
  const isGalaComplete = totalWinnersCount >= GLOBAL_WINNER_LIMIT;
  const isVipLimitReached = loggedInVip?.role === 'vip' && currentVipSpins >= VIP_SPIN_LIMIT;
  
  const isSpinDisabled = isGalaComplete || isVipLimitReached;

  const winnerInfo = useMemo(() => {
    if (!gameState?.currentWinnerId || !gameState?.showResult || !employees) return null;
    return employees.find(e => e.id === gameState.currentWinnerId);
  }, [gameState?.currentWinnerId, gameState?.showResult, employees]);

  // When a VIP logs in, ensure the stage is clean
  useEffect(() => {
    if (!user || !loggedInVip) return;
    updateDocumentNonBlocking(gameStateRef, {
      activeVip: loggedInVip.name,
      isSpinning: false,
      showResult: false,
      currentWinnerId: '',
      triggerBy: '',
      lastUpdate: Date.now()
    });
  }, [loggedInVip, gameStateRef, user]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    // Case-insensitive check against authorized list
    const found = AUTHORIZED_VIPS.find(v => v.id.toLowerCase() === vipIdInput.toLowerCase());
    if (found) {
      setLoggedInVip(found);
      setLoginError('');
    } else {
      setLoginError('Invalid VIP/VVIP ID. Please try your employee ID.');
    }
  };

  const spinningRef = useRef(false);

  const handleSpin = () => {
    if (spinningRef.current) return;
    spinningRef.current = true;
  
    if (gameState?.isSpinning || !user || !loggedInVip || isSpinDisabled) {
      spinningRef.current = false;
      return;
    }
  
    navigator.vibrate?.(200);
  
    updateDocumentNonBlocking(gameStateRef, {
      isSpinning: true,
      showResult: false,
      triggerBy: loggedInVip.name,
      lastUpdate: Date.now(),
      currentWinnerId: '',
    });
  
    if (loggedInVip.role !== 'admin' && vipUsageRef) {
      setDocumentNonBlocking(
        vipUsageRef,
        { spinCount: currentVipSpins + 1 },
        { merge: true }
      );
    }

    spinningRef.current = false;
  };

  const isCurrentlyBusy = gameState?.isSpinning || (gameState?.currentWinnerId && !gameState?.showResult);

  if (!loggedInVip) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm"
        >
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-8 border border-primary/20">
            <Lock className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-black text-white italic uppercase tracking-tighter mb-2">VIP Portal</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mb-8">Enter your Official ID to access</p>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/40" />
              <Input
                placeholder="Official Employee ID"
                value={vipIdInput}
                onChange={(e) => setVipIdInput(e.target.value)}
                className="bg-white/5 border-white/10 h-14 pl-12 text-lg font-bold"
              />
            </div>
            {loginError && (
              <div className="flex items-center gap-2 text-destructive text-xs font-bold uppercase tracking-widest animate-shake">
                <AlertCircle className="w-4 h-4" />
                {loginError}
              </div>
            )}
            <Button type="submit" className="w-full h-14 text-lg font-black bg-primary hover:bg-primary/90 glow-pink uppercase italic tracking-widest">
              Access Controller
            </Button>
          </form>
          
          <Link href="/">
            <Button variant="ghost" className="mt-8 text-white/30 hover:text-white uppercase text-[10px] tracking-widest">
              Back to Home
            </Button>
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center p-6 overflow-x-hidden relative">
      <div className="absolute top-6 left-6 z-50">
        <Link href="/">
          <Button variant="ghost" size="sm" className="text-white/40 hover:text-white hover:bg-white/10 text-[10px] font-black uppercase tracking-widest gap-2">
            <ArrowLeft className="w-3 h-3" />
            Switch Role
          </Button>
        </Link>
      </div>

      <div className="text-center w-full py-8 mt-12 flex flex-col items-center">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="inline-block px-4 py-1 rounded-full bg-primary/10 border border-primary/20 mb-4">
            <span className="text-primary font-black uppercase tracking-widest text-[10px]">
              {loggedInVip.role === 'admin' ? 'VVIP Administrative Access' : 'VIP Authorized Controller'}
            </span>
          </div>
          <h1 className="text-2xl font-black text-white italic uppercase tracking-tighter">Welcome, {loggedInVip.name}</h1>
          <div className="mt-2 text-[10px] text-muted-foreground uppercase font-black tracking-widest opacity-60">
            {loggedInVip.role === 'admin' ? (
              'Unlimited Admin Mode'
            ) : (
              `Spins Remaining: ${Math.max(0, VIP_SPIN_LIMIT - currentVipSpins)}`
            )}
          </div>
        </motion.div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-md py-4">
        <AnimatePresence mode="wait">
          {isGalaComplete ? (
            <motion.div
              key="gala-complete"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center text-center p-8 bg-card/40 rounded-[2rem] border border-secondary/30"
            >
              <CheckCircle2 className="w-20 h-20 text-secondary mb-6 animate-pulse" />
              <h2 className="text-3xl font-black text-white italic uppercase tracking-tighter mb-2">Gala Complete</h2>
              <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest leading-relaxed">
                All {GLOBAL_WINNER_LIMIT} lucky winners have been selected. Thank you for your participation.
              </p>
            </motion.div>
          ) : isVipLimitReached ? (
            <motion.div
              key="limit-reached"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center text-center p-8 bg-card/40 rounded-[2rem] border border-primary/20"
            >
              <Trophy className="w-20 h-20 text-primary mb-6 opacity-30" />
              <h2 className="text-3xl font-black text-white italic uppercase tracking-tighter mb-2">Limit Reached</h2>
              <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest leading-relaxed">
                You have used your {VIP_SPIN_LIMIT} allocated spins for this ceremony. 
              </p>
            </motion.div>
          ) : isCurrentlyBusy ? (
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
              <p className="text-muted-foreground mt-4 text-xs font-bold tracking-[0.3em] uppercase opacity-60">Watch the Stage Screen</p>
            </motion.div>
          ) : winnerInfo ? (
            <motion.div
              key="winner-revealed"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full bg-card/40 border border-primary/30 rounded-[2rem] p-8 backdrop-blur-3xl flex flex-col items-center text-center shadow-[0_0_80px_rgba(237,0,140,0.2)] relative"
            >
              <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-20 h-20 bg-secondary rounded-full flex items-center justify-center shadow-2xl border-4 border-background">
                <Trophy className="w-10 h-10 text-background" />
              </div>
              
              <div className="relative w-40 h-40 rounded-3xl overflow-hidden border-4 border-primary/50 mb-6 shadow-xl mt-6">
                <Image src={winnerInfo.imageUrl} alt={winnerInfo.name} fill className="object-cover" />
              </div>

              <div className="mb-8">
                <h2 className="text-primary font-black text-[10px] uppercase tracking-[0.4em] mb-2">WINNER SELECTED</h2>
                <h1 className="text-3xl font-black text-white italic uppercase tracking-tight leading-none mb-2">{winnerInfo.name}</h1>
                <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest">{winnerInfo.title}</p>
              </div>

              <button
                onClick={handleSpin}
                disabled={isSpinDisabled}
                className="w-full bg-primary hover:bg-primary/90 text-white font-black py-5 rounded-2xl flex items-center justify-center gap-3 transition-all active:scale-95 shadow-lg glow-pink disabled:opacity-50 disabled:grayscale"
              >
                <RefreshCw className="w-6 h-6" />
                <span className="italic uppercase tracking-widest text-sm">
                  {isGalaComplete ? 'EVENT COMPLETE' : isVipLimitReached ? 'LIMIT REACHED' : 'START NEXT SPIN'}
                </span>
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="spin-button"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 1.2, opacity: 0 }}
              className="flex flex-col items-center"
            >
              <button
                onClick={handleSpin}
                disabled={!user || isSpinDisabled}
                className="w-60 h-60 rounded-full bg-primary flex flex-col items-center justify-center text-white font-black text-5xl shadow-[0_0_60px_rgba(237,0,140,0.6)] active:scale-90 transition-all relative group disabled:opacity-50 disabled:grayscale"
              >
                {!isSpinDisabled && <div className="absolute inset-0 rounded-full border-8 border-white/20 animate-[ping_3s_infinite] group-active:animate-none" />}
                <span className="tracking-tighter italic">{isGalaComplete ? 'END' : 'SPIN'}</span>
                <span className="text-[10px] uppercase tracking-[0.4em] font-bold opacity-70 mt-4 text-center px-4">
                  {isGalaComplete ? 'ALL AWARDS GIVEN' : isVipLimitReached ? 'LIMIT REACHED' : 'TAP TO START'}
                </span>
              </button>
              <div className="mt-8 text-white/40 text-[10px] font-black uppercase tracking-[0.5em]">
                {isGalaComplete ? 'The Ceremony has Concluded' : 'Ready for the Ceremony'}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="w-full max-w-md mt-8 flex flex-col items-center">
        <div className="flex items-center gap-3 mb-4 opacity-50 w-full">
          <Trophy className="w-4 h-4 text-primary" />
          <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-white">Recent Award Winners</h3>
          <div className="h-px flex-1 bg-white/10" />
        </div>
        
        <div className="space-y-3 w-full">
          {allWinners && allWinners.length > 0 ? (
            allWinners.slice(0, 5).map((winner) => (
              <motion.div 
                key={winner.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-4 p-3 bg-white/5 rounded-2xl border border-white/5"
              >
                <div className="relative w-10 h-10 rounded-full overflow-hidden border border-primary/20">
                  <Image src={winner.imageUrl} alt={winner.name} fill className="object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white truncate">{winner.name}</div>
                  <div className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest truncate">{winner.title}</div>
                </div>
                <div className="text-[10px] font-black italic text-secondary">#{totalWinnersCount - allWinners.indexOf(winner)}</div>
              </motion.div>
            ))
          ) : (
            <div className="text-center py-4 text-[10px] text-white/20 font-bold uppercase tracking-widest italic">
              No winners announced yet
            </div>
          )}
        </div>
      </div>

      <div className="w-full text-center py-8">
        <p className="text-[9px] text-muted-foreground uppercase tracking-[0.4em] font-bold opacity-30">
          MytelPay Gala Night 2025 • Celebrating Success
        </p>
      </div>
    </div>
  );
}

export default function RemotePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex flex-col items-center justify-center">
      <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-6" />
      <div className="text-primary font-black tracking-[0.3em] text-[9px] uppercase animate-pulse">CONNECTING CONTROLLER...</div>
    </div>}>
      <RemoteContent />
    </Suspense>
  );
}
