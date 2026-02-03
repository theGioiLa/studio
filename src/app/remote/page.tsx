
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
import { Trophy, RefreshCw, ArrowLeft, Lock, Key, AlertCircle, CheckCircle2, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { employees as rawEmployees } from '../display/employees';

const SUPER_ADMIN_IDS = ['300756', '140383']; // Chairman & CEO
const GLOBAL_WINNER_LIMIT = 15;
const VIP_SPIN_LIMIT = 2;

function RemoteContent() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const [vipIdInput, setVipIdInput] = useState('');
  const [loggedInVip, setLoggedInVip] = useState<{ id: string; name: string; role: string; isSuperAdmin: boolean } | null>(null);
  const [loginError, setLoginError] = useState('');

  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const { data: employees } = useCollection(employeesRef);

  // Dynamically generate authorized VIP list from Firestore data or fallback to raw
  const authorizedVips = useMemo(() => {
    const list = employees && employees.length > 0 ? employees : rawEmployees.map(e => ({
      ...e,
      id: (e.id || e.name.toLowerCase().replace(/[^a-z0-9]/g, '')).toString(),
      role: e.role || 'Normal'
    }));

    return list
      .filter((e: any) => e.role !== 'Normal')
      .map((e: any) => ({
        id: e.id,
        name: e.name,
        role: e.role === 'VVIP' ? 'admin' : 'vip',
        isSuperAdmin: SUPER_ADMIN_IDS.includes(e.id)
      }));
  }, [employees]);

  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'desc')), [db]);
  const vipUsageRef = useMemoFirebase(() => loggedInVip ? doc(db, 'vipUsage', loggedInVip.id) : null, [db, loggedInVip]);
  
  const { data: gameState } = useDoc(gameStateRef);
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

  useEffect(() => {
    if (!user || !loggedInVip) return;
    updateDocumentNonBlocking(gameStateRef, {
      activeVip: loggedInVip.name,
      lastUpdate: Date.now()
    });
  }, [loggedInVip, gameStateRef, user]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const found = authorizedVips.find(v => v.id.toLowerCase() === vipIdInput.toLowerCase());
    if (found) {
      setLoggedInVip(found);
      setLoginError('');
    } else {
      setLoginError('Invalid ID. Use your Official Employee ID.');
    }
  };

  const handleSpin = () => {
    if (!user || !loggedInVip || isSpinDisabled || gameState?.isSpinning) return;
    navigator.vibrate?.(200);
  
    updateDocumentNonBlocking(gameStateRef, {
      isSpinning: true,
      showResult: false,
      triggerBy: loggedInVip.name,
      lastUpdate: Date.now(),
      currentWinnerId: '',
    });
  
    if (loggedInVip.role !== 'admin' && vipUsageRef) {
      setDocumentNonBlocking(vipUsageRef, { spinCount: currentVipSpins + 1 }, { merge: true });
    }
  };

  if (!loggedInVip) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-8 border border-primary/20">
            <Lock className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-black text-white italic uppercase tracking-tighter mb-2">Gala Access</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mb-8">Enter Official ID</p>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/40" />
              <Input
                placeholder="Official ID"
                value={vipIdInput}
                onChange={(e) => setVipIdInput(e.target.value)}
                className="bg-white/5 border-white/10 h-14 pl-12 text-lg font-bold"
              />
            </div>
            {loginError && <div className="text-destructive text-xs font-bold uppercase tracking-widest">{loginError}</div>}
            <Button type="submit" className="w-full h-14 text-lg font-black bg-primary hover:bg-primary/90 glow-pink uppercase italic tracking-widest">
              Enter Controller
            </Button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center p-6 relative">
      <div className="absolute top-6 left-6 z-50 flex gap-2">
        <Link href="/">
          <Button variant="ghost" size="sm" className="text-white/40 hover:text-white uppercase text-[10px] font-black tracking-widest gap-2">
            <ArrowLeft className="w-3 h-3" /> Back
          </Button>
        </Link>
        {loggedInVip.isSuperAdmin && (
          <Link href="/admin">
            <Button variant="outline" size="sm" className="border-secondary/30 text-secondary uppercase text-[10px] font-black tracking-widest gap-2">
              <Settings className="w-3 h-3" /> Admin Panel
            </Button>
          </Link>
        )}
      </div>

      <div className="text-center w-full mt-16 mb-8">
        <div className="inline-block px-4 py-1 rounded-full bg-primary/10 border border-primary/20 mb-4">
          <span className="text-primary font-black uppercase tracking-widest text-[10px]">
            {loggedInVip.isSuperAdmin ? 'Super Admin Mode' : loggedInVip.role === 'admin' ? 'VVIP Access' : 'VIP Access'}
          </span>
        </div>
        <h1 className="text-2xl font-black text-white italic uppercase tracking-tighter">Hello, {loggedInVip.name}</h1>
        <p className="mt-2 text-[10px] text-muted-foreground uppercase font-black tracking-widest">
          {loggedInVip.role === 'admin' ? 'Unlimited Spins' : `Spins Remaining: ${Math.max(0, VIP_SPIN_LIMIT - currentVipSpins)}`}
        </p>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-md">
        <AnimatePresence mode="wait">
          {isGalaComplete ? (
            <motion.div key="complete" className="text-center p-8 bg-card/40 rounded-[2rem] border border-secondary/30">
              <CheckCircle2 className="w-20 h-20 text-secondary mx-auto mb-6" />
              <h2 className="text-3xl font-black text-white italic uppercase mb-2">Gala Complete</h2>
              <p className="text-muted-foreground text-[10px] font-bold uppercase tracking-widest">All 15 awards presented</p>
            </motion.div>
          ) : gameState?.isSpinning ? (
            <motion.div key="spinning" className="text-center">
              <div className="w-48 h-48 rounded-full border-8 border-primary/20 border-t-primary animate-spin mb-8 shadow-glow" />
              <div className="text-primary text-4xl font-black italic uppercase animate-pulse">Spinning...</div>
            </motion.div>
          ) : winnerInfo ? (
            <motion.div key="winner" className="w-full bg-card/40 border border-primary/30 rounded-[2rem] p-8 backdrop-blur-3xl flex flex-col items-center shadow-glow">
              <Trophy className="w-12 h-12 text-secondary mb-4" />
              <div className="relative w-40 h-40 rounded-3xl overflow-hidden border-4 border-primary/50 mb-6 shadow-xl">
                <Image src={winnerInfo.imageUrl} alt={winnerInfo.name} fill className="object-cover" />
              </div>
              <h2 className="text-2xl font-black text-white italic uppercase text-center mb-1">{winnerInfo.name}</h2>
              <p className="text-muted-foreground text-xs font-bold uppercase mb-8">{winnerInfo.title}</p>
              <Button onClick={handleSpin} disabled={isSpinDisabled} className="w-full h-14 bg-primary glow-pink font-black italic uppercase tracking-widest">
                Start Next Spin
              </Button>
            </motion.div>
          ) : (
            <motion.button
              onClick={handleSpin}
              disabled={isSpinDisabled}
              className="w-60 h-60 rounded-full bg-primary flex flex-col items-center justify-center text-white font-black shadow-glow active:scale-90 transition-all disabled:opacity-50 disabled:grayscale"
            >
              <span className="text-5xl italic tracking-tighter">SPIN</span>
              <span className="text-[10px] uppercase tracking-[0.4em] mt-4">Tap to Start</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function RemotePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center">Loading Controller...</div>}>
      <RemoteContent />
    </Suspense>
  );
}
