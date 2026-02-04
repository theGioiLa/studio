
'use client';

import { useEffect, useCallback, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { 
  useFirestore, 
  useDoc, 
  useCollection, 
  useMemoFirebase,
  updateDocumentNonBlocking,
  setDocumentNonBlocking,
  deleteDocumentNonBlocking,
  useAuth,
  useUser,
  initiateAnonymousSignIn
} from '@/firebase';
import { collection, doc, query, orderBy, getDocs } from 'firebase/firestore';
import { SlotMachine } from '@/components/display/slot-machine';
import { SidebarWinners } from '@/components/display/sidebar-winners';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';
import { Button } from '@/components/ui/button';
import { RefreshCcw, Home, Clock, Trophy, Users, CheckCircle2, BarChart3, Star, Crown } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
} from "@/components/ui/dialog";
import Image from 'next/image';
import { ScrollArea } from '@/components/ui/scroll-area';
import { motion, AnimatePresence as FramerAnimatePresence } from 'framer-motion';

function MytelPayLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="100" height="100" rx="25" fill="#ED008C" />
      <path d="M32 65V48C32 42 35.5 38 40 38C44.5 38 47.5 41.5 49 45C50.5 41.5 53.5 38 58 38C62.5 38 66 42 66 48V65" stroke="white" strokeWidth="7" strokeLinecap="round" />
      <circle cx="25" cy="28" r="4.5" fill="white" />
      <circle cx="36" cy="20" r="4" fill="white" />
      <circle cx="48" cy="17" r="3.5" fill="white" />
      <circle cx="59" cy="18" r="3" fill="white" />
      <circle cx="68" cy="22" r="2.5" fill="white" />
      <circle cx="75" cy="27" r="2" fill="white" />
      <circle cx="80" cy="33" r="1.5" fill="white" />
      <circle cx="75" cy="72" r="4.5" fill="white" />
      <circle cx="64" cy="80" r="4" fill="white" />
      <circle cx="52" cy="83" r="3.5" fill="white" />
      <circle cx="41" cy="82" r="3" fill="white" />
      <circle cx="32" cy="78" r="2.5" fill="white" />
      <circle cx="25" cy="73" r="2" fill="white" />
      <circle cx="20" cy="67" r="1.5" fill="white" />
    </svg>
  );
}

function FireworksEffect() {
  const particles = Array.from({ length: 30 });
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {particles.map((_, i) => (
        <motion.div
          key={i}
          initial={{ x: '50%', y: '50%', scale: 0, opacity: 0 }}
          animate={{ 
            x: `${Math.random() * 100}%`, 
            y: `${Math.random() * 100}%`, 
            scale: [0, 1.5, 1, 0], 
            opacity: [0, 1, 0.8, 0] 
          }}
          transition={{ duration: 3 + Math.random() * 3, repeat: Infinity, delay: Math.random() * 5 }}
          className="absolute w-3 h-3 rounded-full"
          style={{ 
            backgroundColor: i % 3 === 0 ? '#FFD700' : i % 3 === 1 ? '#ED008C' : '#FFFFFF',
            boxShadow: `0 0 20px ${i % 3 === 0 ? '#FFD700' : i % 3 === 1 ? '#ED008C' : '#FFFFFF'}` 
          }}
        />
      ))}
    </div>
  );
}

interface Employee {
  id: string;
  name: string;
  title: string;
  department: string;
  imageUrl: string;
  status: 'available' | 'won';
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

export default function DisplayPage() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  const [isResetting, setIsResetting] = useState(false);
  const [showWinnerDialog, setShowWinnerDialog] = useState(false);
  const [showSummaryDialog, setShowSummaryDialog] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [capturedWinner, setCapturedWinner] = useState<Employee | null>(null);
  const winnerDialogTriggeredRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isUserLoading && !user) initiateAnonymousSignIn(auth);
  }, [user, isUserLoading, auth]);

  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const prizesRef = useMemoFirebase(() => query(collection(db, 'prizes'), orderBy('rank', 'desc')), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'asc')), [db]);

  const { data: gameState } = useDoc(gameStateRef);
  const { data: employees } = useCollection<Employee>(employeesRef);
  const { data: prizes } = useCollection<Prize>(prizesRef);
  const { data: winners } = useCollection(winnersQuery);

  const totalWinnersCount = winners?.length || 0;
  const totalParticipantsCount = employees?.length || 0;
  const availableCount = employees?.filter(e => e.status === 'available').length || 0;
  
  const totalAwardCapacity = useMemo(() => prizes?.reduce((acc, p) => acc + (p.quantity || 0), 0) || 0, [prizes]);
  const isGalaComplete = totalAwardCapacity > 0 && totalWinnersCount >= totalAwardCapacity;

  const currentPrizeTier = useMemo(() => {
    if (!prizes || prizes.length === 0) return null;
    let count = 0;
    const sorted = [...prizes].sort((a, b) => b.rank - a.rank);
    for (const p of sorted) {
      count += p.quantity;
      if (totalWinnersCount < count) return p;
    }
    return sorted[sorted.length - 1];
  }, [prizes, totalWinnersCount]);

  const sortedWinners = useMemo(() => {
    if (!winners) return [];
    return [...winners].sort((a, b) => {
      const rankA = a.prizeRank ?? 999;
      const rankB = b.prizeRank ?? 999;
      if (rankA !== rankB) return rankA - rankB;
      return (a.timestamp || 0) - (b.timestamp || 0);
    });
  }, [winners]);

  const handleSpinFinish = useCallback(() => {
    if (gameState?.currentWinnerId && winnerDialogTriggeredRef.current !== `${gameState.currentWinnerId}-${gameState.lastUpdate}`) {
      winnerDialogTriggeredRef.current = `${gameState.currentWinnerId}-${gameState.lastUpdate}`;
      
      const winnerId = gameState.currentWinnerId;
      const winnerData = employees?.find(e => e.id === winnerId);

      if (winnerId && winnerData) {
        setCapturedWinner(winnerData);
        setDocumentNonBlocking(doc(db, 'winners', winnerId), {
          id: winnerId,
          employeeId: winnerId,
          name: winnerData.name || "",
          imageUrl: winnerData.imageUrl || "",
          title: winnerData.title || "",
          department: winnerData.department || "",
          timestamp: Date.now(),
          prizeId: currentPrizeTier?.id || 'unknown',
          prizeName: currentPrizeTier?.name || 'Gala Award',
          prizeIcon: currentPrizeTier?.icon || '🎁',
          prizeValue: currentPrizeTier?.valueMMK || 0,
          prizeRank: currentPrizeTier?.rank || 999
        }, { merge: true });
        
        updateDocumentNonBlocking(doc(db, 'employees', winnerId), { status: 'won' });
      }

      setCountdown(5);
      setShowWinnerDialog(true);
      updateDocumentNonBlocking(gameStateRef, { 
        isSpinning: false, 
        showResult: true, 
        lastUpdate: Date.now() 
      });
    }
  }, [gameState?.currentWinnerId, gameState?.lastUpdate, gameStateRef, employees, db, currentPrizeTier]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (showWinnerDialog && countdown > 0) {
      timer = setInterval(() => setCountdown(prev => Math.max(0, prev - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [showWinnerDialog, countdown]);

  const closeWinnerDialog = () => {
    if (countdown > 0) return;
    updateDocumentNonBlocking(gameStateRef, { currentWinnerId: '', showResult: false, triggerBy: '', lastUpdate: Date.now() });
    setShowWinnerDialog(false);
    setCapturedWinner(null);
  };

  const handleReset = async () => {
    setIsResetting(true);
    try {
      const winnersSnap = await getDocs(collection(db, 'winners'));
      winnersSnap.forEach((d) => deleteDocumentNonBlocking(doc(db, 'winners', d.id)));
      const employeesSnap = await getDocs(collection(db, 'employees'));
      employeesSnap.forEach((d) => updateDocumentNonBlocking(doc(db, 'employees', d.id), { status: 'available' }));
      const usageSnap = await getDocs(collection(db, 'vipUsage'));
      usageSnap.forEach((d) => deleteDocumentNonBlocking(doc(db, 'vipUsage', d.id)));
      setDocumentNonBlocking(gameStateRef, { isSpinning: false, showResult: false, triggerBy: '', currentWinnerId: '', mode: 'live', activeVip: null, lastUpdate: Date.now() }, { merge: true });
      toast({ title: "Session Reset" });
    } finally {
      setIsResetting(false);
    }
  };

  if (gameState === undefined) return (
    <div className="h-screen bg-background flex flex-col items-center justify-center gap-8">
      <MytelPayLogo className="w-24 h-24 animate-pulse drop-shadow-[0_0_20px_rgba(237,0,140,0.6)]" />
      <div className="font-bold text-primary uppercase tracking-[0.5em]">System Initializing...</div>
    </div>
  );

  return (
    <div className="h-screen bg-background text-foreground flex flex-col overflow-hidden">
      <Toaster />
      <header className="px-8 py-4 flex justify-between items-center border-b border-white/5 bg-black/60 backdrop-blur-3xl z-40">
        <div className="flex items-center gap-4 w-[300px]">
          <MytelPayLogo className="w-14 h-14 drop-shadow-[0_0_15px_rgba(237,0,140,0.6)]" />
          <div>
            <h1 className="text-2xl font-black text-white uppercase italic leading-none">MytelPay Gala</h1>
            <p className="text-secondary font-bold tracking-[0.4em] uppercase text-[10px] mt-1">Ready to Spin</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={isResetting} className="border-primary/20 text-[10px] font-bold uppercase h-10"><RefreshCcw className={`w-3 h-3 mr-2 ${isResetting ? 'animate-spin' : ''}`} />Reset</Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-card border-primary/20">
              <AlertDialogHeader><AlertDialogTitle>Confirm Session Reset</AlertDialogTitle></AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleReset}>Confirm</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 relative flex flex-col justify-center items-center bg-black/20">
          <SlotMachine 
            employees={employees || []} 
            isSpinning={gameState?.isSpinning || false} 
            winnerId={gameState?.currentWinnerId || ''} 
            lastUpdate={gameState?.lastUpdate}
            onFinish={handleSpinFinish} 
          />
        </section>
        <aside className="w-[420px] border-l border-white/5 bg-black/60 backdrop-blur-3xl flex flex-col">
          <div className="p-8 border-b border-white/5 bg-black/40"><h2 className="text-xl font-black italic uppercase text-gold flex items-center gap-3"><Trophy className="w-6 h-6 text-secondary" /> Hall of Fame</h2></div>
          <div className="flex-1 overflow-y-auto p-6"><SidebarWinners winners={sortedWinners} /></div>
        </aside>
      </main>

      <Dialog open={showWinnerDialog} onOpenChange={(open) => !open && closeWinnerDialog()}>
        <DialogContent className="bg-[#2D001C] border-[#FBAE17]/40 shadow-[0_0_100px_rgba(237,0,140,0.2)] max-w-sm p-0 overflow-hidden border-2 rounded-[3rem] z-[100] outline-none">
          <DialogHeader className="p-4 border-b border-white/5 bg-[#4A002E]">
            <DialogTitle className="text-xl font-black italic uppercase text-white text-center">WINNER REVEALED!</DialogTitle>
          </DialogHeader>
          <div className="relative p-6 flex flex-col items-center">
            {currentPrizeTier && (
              <div className="relative flex items-center justify-center gap-4 px-4 py-3 bg-[#FBAE17] text-black rounded-full font-black uppercase tracking-tighter mb-8 w-full h-14">
                <span className="text-2xl">{currentPrizeTier.icon}</span>
                <span className="w-px h-6 bg-black/20" />
                <span className="text-xl italic">{(currentPrizeTier.valueMMK || 0).toLocaleString()} MMK</span>
              </div>
            )}
            <div className="relative w-40 h-40 rounded-[2rem] overflow-hidden border-4 border-[#ED008C]/40 mb-4 shadow-2xl">
              {capturedWinner && <Image src={capturedWinner.imageUrl || "https://picsum.photos/seed/winner/400/400"} alt="Winner" fill className="object-cover" />}
            </div>
            <h2 className="text-2xl font-black text-[#FBAE17] uppercase italic mb-2">{capturedWinner?.name}</h2>
            <div className="text-[8px] text-white/90 font-black uppercase tracking-[0.2em] bg-black/40 px-6 py-2 rounded-full border border-white/10">{capturedWinner?.department} • {capturedWinner?.title}</div>
            <Button onClick={closeWinnerDialog} disabled={countdown > 0} className="w-full mt-8 h-14 text-sm text-white font-black bg-[#ED008C] uppercase italic tracking-widest rounded-2xl border-b-4 border-black/20 active:translate-y-0.5">
              {countdown > 0 ? <><Clock className="w-4 h-4 animate-spin mr-2" /> {countdown}S</> : "CONTINUE CELEBRATION"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
