'use client';

import { useEffect, Suspense, useMemo, useState, useRef } from 'react';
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
import { Trophy, Crown, Loader2, Sparkles, Key, ChevronRight, Clock, PartyPopper } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Image from 'next/image';

interface GameState {
  isSpinning: boolean;
  showResult: boolean;
  triggerBy: string;
  currentWinnerId: string;
  mode: string;
  activeVip: string | null;
  lastUpdate: number;
}

interface VipUsage {
  id: string;
  spinCount: number;
  maxSpins: number;
}

interface Employee {
  id: string;
  name: string;
  title: string;
  department: string;
  imageUrl: string;
  status: 'available' | 'won';
  role: string;
}

interface Prize {
  id: string;
  name: string;
  icon: string;
  valueMMK: number;
  quantity: number;
  rank: number;
  eligibleEmployeeIds?: string[];
}

function RemoteContent() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const [vipIdInput, setVipIdInput] = useState('');
  const [loggedInVip, setLoggedInVip] = useState<{ id: string; name: string; role: string } | null>(null);
  const [loginError, setLoginError] = useState('');
  const [isOptimisticSpinning, setIsOptimisticSpinning] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const prizesRef = useMemoFirebase(() => query(collection(db, 'prizes'), orderBy('rank', 'desc')), [db]);
  const winnersRef = useMemoFirebase(() => collection(db, 'winners'), [db]);
  const vipUsageRef = useMemoFirebase(() => loggedInVip ? doc(db, 'vipUsage', loggedInVip.id) : null, [db, loggedInVip]);
  
  const { data: employees } = useCollection<Employee>(employeesRef);
  const { data: gameState } = useDoc<GameState>(gameStateRef);
  const { data: prizes } = useCollection<Prize>(prizesRef);
  const { data: winners } = useCollection(winnersRef);
  const { data: vipUsage } = useDoc<VipUsage>(vipUsageRef);

  const currentWinnerRef = useMemoFirebase(() => 
    gameState?.currentWinnerId ? doc(db, 'employees', gameState.currentWinnerId) : null
  , [db, gameState?.currentWinnerId]);
  
  const { data: winnerData } = useDoc<Employee>(currentWinnerRef);

  const totalWinnersCount = winners?.length || 0;
  const totalAwardCapacity = prizes?.reduce((acc, p) => acc + (p.quantity || 0), 0) || 0;
  const isCampaignFinished = totalAwardCapacity > 0 && totalWinnersCount >= totalAwardCapacity;

  const isMyTurn = gameState?.activeVip === loggedInVip?.id;
  const hasSpinsLeft = (vipUsage?.maxSpins || 0) > (vipUsage?.spinCount || 0);

  useEffect(() => {
    if (!gameState?.isSpinning && !gameState?.showResult) {
      setIsOptimisticSpinning(false);
    }
    if (gameState?.isSpinning) {
      setIsOptimisticSpinning(true);
    }
    if (gameState?.showResult) {
      setIsOptimisticSpinning(false);
    }
  }, [gameState?.isSpinning, gameState?.showResult]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (gameState?.showResult && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [gameState?.showResult, countdown]);

  useEffect(() => {
    if (gameState?.showResult && !isOptimisticSpinning) {
      setCountdown(5);
    }
  }, [gameState?.showResult, isOptimisticSpinning]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const found = employees?.find(e => e.id.toLowerCase() === vipIdInput.toLowerCase());
    if (found) {
      if (found.role !== 'VVIP' && found.role !== 'Super Admin') {
        setLoginError('Access restricted to VVIP only.');
        return;
      }
      setLoggedInVip({ id: found.id, name: found.name, role: found.role });
      setLoginError('');
    } else {
      setLoginError('Invalid VVIP ID.');
    }
  };

  const handleSpin = () => {
    if (!isMyTurn || !hasSpinsLeft || isOptimisticSpinning || !loggedInVip || !employees || !prizes || isCampaignFinished) return;
    
    setIsOptimisticSpinning(true);
    if (navigator.vibrate) navigator.vibrate(200);

    // 1. Determine Current Prize Tier (Honor first, then 1st)
    let currentPrize: Prize | null = null;
    let accumulatedQuantity = 0;
    const sortedPrizes = [...prizes].sort((a, b) => b.rank - a.rank);
    for (const p of sortedPrizes) {
      accumulatedQuantity += p.quantity;
      if (totalWinnersCount < accumulatedQuantity) {
        currentPrize = p;
        break;
      }
    }
    if (!currentPrize) currentPrize = sortedPrizes[sortedPrizes.length - 1];

    // 2. Filter Pool
    const alreadyWonIds = new Set(winners?.map((w: any) => w.employeeId) || []);
    const availablePool = employees.filter(e => e.status === 'available' && !alreadyWonIds.has(e.id));
    const whitelist = currentPrize.eligibleEmployeeIds || [];
    let eligiblePool = availablePool;
    if (whitelist.length > 0) {
      const filtered = availablePool.filter(e => whitelist.includes(e.id));
      if (filtered.length > 0) eligiblePool = filtered;
    }

    if (eligiblePool.length === 0) {
      setIsOptimisticSpinning(false);
      return;
    }

    // 3. Select Winner
    const randomIndex = Math.floor(Math.random() * eligiblePool.length);
    const selectedWinnerId = eligiblePool[randomIndex].id;

    // 4. Atomic Updates
    updateDocumentNonBlocking(gameStateRef, {
      isSpinning: true,
      showResult: false,
      triggerBy: loggedInVip.name,
      lastUpdate: Date.now(),
      currentWinnerId: selectedWinnerId,
    });

    setDocumentNonBlocking(doc(db, 'vipUsage', loggedInVip.id), {
      id: loggedInVip.id,
      spinCount: (vipUsage?.spinCount || 0) + 1,
      maxSpins: vipUsage?.maxSpins || 0
    }, { merge: true });
  };

  const handleContinue = () => {
    if (countdown > 0) return;
    updateDocumentNonBlocking(gameStateRef, {
      currentWinnerId: '',
      showResult: false,
      triggerBy: '',
      lastUpdate: Date.now()
    });
    setIsOptimisticSpinning(false);
  };

  if (!loggedInVip) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-sm:px-4 max-w-sm py-12">
          <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mb-8 border-2 border-primary/20 mx-auto shadow-[0_0_30px_rgba(237,0,140,0.2)]">
            <Crown className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-4xl font-black text-white italic uppercase tracking-tighter mb-2">VVIP Remote</h1>
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-primary/40" />
              <Input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="VVIP ID"
                value={vipIdInput}
                onChange={(e) => setVipIdInput(e.target.value.replace(/[^0-9]/g, ''))}
                className="bg-white/5 border-white/10 h-16 pl-14 text-xl font-bold rounded-2xl"
              />
            </div>
            {loginError && <div className="text-destructive text-xs font-black uppercase tracking-widest bg-destructive/10 py-3 rounded-xl px-4">{loginError}</div>}
            <Button type="submit" className="w-full h-16 text-xl font-black bg-primary uppercase italic tracking-widest rounded-2xl">Connect Device</Button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center p-6 relative overflow-hidden">
      <div className="text-center w-full mt-24 mb-8 flex flex-col items-center relative z-10">
        <div className="inline-flex items-center gap-3 px-6 py-2 rounded-full bg-secondary/10 border border-secondary/30 mb-6">
          <Crown className="w-4 h-4 text-secondary" />
          <span className="text-secondary font-black uppercase tracking-widest text-[11px]">{loggedInVip.role}</span>
        </div>
        <h1 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-tight px-4">{loggedInVip.name}</h1>
        {!isCampaignFinished && (
          <div className="mt-4 flex items-center gap-4">
            <div className="px-4 py-1.5 bg-white/5 rounded-full border border-white/10">
              <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Remaining Spins: </span>
              <span className="text-secondary font-black ml-2">{Math.max(0, (vipUsage?.maxSpins || 0) - (vipUsage?.spinCount || 0))}</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-md relative z-10 px-4">
        <AnimatePresence mode="wait">
          {isCampaignFinished ? (
            <motion.div key="finished" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center p-10 bg-secondary/10 rounded-[3rem] border-2 border-secondary/20 flex flex-col items-center w-full backdrop-blur-3xl">
               <PartyPopper className="w-20 h-20 text-secondary mb-6" />
               <h2 className="text-3xl font-black text-white uppercase italic mb-4">Campaign Kết thúc</h2>
               <p className="text-white/60 text-sm font-bold uppercase tracking-widest leading-relaxed">
                 Cảm ơn VIP {loggedInVip.name} đã tham gia quay thưởng và đồng hành cùng sự kiện.
               </p>
            </motion.div>
          ) : !isMyTurn ? (
            <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center p-12 bg-white/5 backdrop-blur-2xl rounded-[3rem] border-2 border-primary/20 flex flex-col items-center w-full">
               <Loader2 className="w-16 h-16 text-primary/40 mb-6 animate-spin" />
               <h2 className="text-2xl font-black text-white uppercase italic mb-2">Locked</h2>
               <p className="text-white/40 text-[10px] font-bold uppercase tracking-[0.2em]">Waiting for MC authorization...</p>
            </motion.div>
          ) : (gameState?.showResult) ? (
            <motion.div 
              key="winner" 
              initial={{ opacity: 0, scale: 0.8 }} 
              animate={{ opacity: 1, scale: 1 }} 
              className="flex flex-col items-center justify-center text-center w-full p-8 bg-secondary/10 border-2 border-secondary/40 rounded-[3.5rem] backdrop-blur-3xl"
            >
              {winnerData ? (
                <>
                  <Trophy className="w-20 h-20 text-secondary mb-6 animate-bounce" />
                  <div className="relative w-48 h-48 rounded-[2.5rem] overflow-hidden border-4 border-secondary shadow-2xl mb-6">
                    <Image src={winnerData.imageUrl || `https://picsum.photos/seed/${winnerData.id}/400/400`} alt={winnerData.name} fill className="object-cover" />
                  </div>
                  <h3 className="text-3xl font-black text-secondary uppercase italic tracking-tighter mb-2 leading-tight">{winnerData.name}</h3>
                  <p className="text-[10px] text-white/40 font-black uppercase tracking-[0.3em] mb-10">{winnerData.department}</p>
                </>
              ) : (
                <div className="flex flex-col items-center py-12">
                   <Loader2 className="w-12 h-12 text-secondary animate-spin mb-4" />
                   <p className="text-secondary font-bold uppercase text-[10px] tracking-widest">Loading Result...</p>
                </div>
              )}
              <Button onClick={handleContinue} disabled={countdown > 0} className="w-full h-16 bg-primary text-white font-black uppercase italic tracking-widest rounded-2xl glow-pink border-b-4 border-black/20 flex items-center justify-center gap-3 disabled:opacity-70">
                {countdown > 0 ? <><Clock className="w-5 h-5 animate-spin" /> {countdown}s</> : <>Continue <ChevronRight className="w-5 h-5" /></>}
              </Button>
            </motion.div>
          ) : (gameState?.isSpinning || isOptimisticSpinning) ? (
            <motion.div key="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center text-center w-full">
              <div className="relative w-64 h-64 flex items-center justify-center mb-10">
                <div className="absolute inset-0 border-8 border-primary border-t-transparent rounded-full animate-spin" />
                <Sparkles className="absolute w-20 h-20 text-secondary animate-pulse" />
              </div>
              <div className="text-primary text-4xl font-black italic uppercase animate-pulse">Spinning...</div>
            </motion.div>
          ) : (!hasSpinsLeft) ? (
            <motion.div key="quota" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center p-12 bg-secondary/10 rounded-[3rem] border-2 border-secondary/20 flex flex-col items-center w-full">
               <Trophy className="w-16 h-16 text-secondary mb-6" />
               <h2 className="text-2xl font-black text-white uppercase italic mb-2">Done</h2>
               <p className="text-white/80 text-[11px] font-bold uppercase tracking-[0.15em]">All spins completed.</p>
            </motion.div>
          ) : (
            <motion.button onClick={handleSpin} whileTap={{ scale: 0.95 }} className="w-64 h-64 rounded-full bg-primary flex flex-col items-center justify-center text-white font-black shadow-[0_0_60px_rgba(237,0,140,0.5)] relative">
              <span className="text-5xl italic tracking-tighter">SPIN</span>
              <span className="text-[10px] uppercase tracking-[0.3em] mt-4 opacity-60 font-black">Tap to Start</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-auto py-12 flex items-center gap-3 px-6 py-3 bg-white/5 rounded-full border border-white/10">
        <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">Gala Uplink: Active</span>
      </div>
    </div>
  );
}

export default function RemotePage() {
  return (
    <Suspense fallback={null}>
      <RemoteContent />
    </Suspense>
  );
}
