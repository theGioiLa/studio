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
import { RefreshCcw, Home, Clock, Trophy, Users, CheckCircle2, BarChart3, Star, Crown, ChevronRight } from 'lucide-react';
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

/**
 * Official MytelPay Logo Component
 * Refined to match the brand image: magenta background, white 'm', and arcs of dots.
 */
function MytelPayLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="100" height="100" rx="25" fill="#ED008C" />
      <path d="M32 65V48C32 42 35.5 38 40 38C44.5 38 47.5 41.5 49 45C50.5 41.5 53.5 38 58 38C62.5 38 66 42 66 48V65" stroke="white" strokeWidth="7" strokeLinecap="round" />
      
      {/* Upper arc of dots */}
      <circle cx="25" cy="28" r="4.5" fill="white" />
      <circle cx="36" cy="20" r="4" fill="white" />
      <circle cx="48" cy="17" r="3.5" fill="white" />
      <circle cx="59" cy="18" r="3" fill="white" />
      <circle cx="68" cy="22" r="2.5" fill="white" />
      <circle cx="75" cy="27" r="2" fill="white" />
      <circle cx="80" cy="33" r="1.5" fill="white" />
      
      {/* Lower arc of dots */}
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
          initial={{ 
            x: '50%', 
            y: '50%', 
            scale: 0, 
            opacity: 0 
          }}
          animate={{ 
            x: `${Math.random() * 100}%`, 
            y: `${Math.random() * 100}%`, 
            scale: [0, 1.5, 1, 0], 
            opacity: [0, 1, 0.8, 0] 
          }}
          transition={{ 
            duration: 3 + Math.random() * 3, 
            repeat: Infinity, 
            delay: Math.random() * 5,
            ease: "easeOut" 
          }}
          className="absolute w-3 h-3 rounded-full"
          style={{ 
            backgroundColor: i % 3 === 0 ? '#FFD700' : i % 3 === 1 ? '#ED008C' : '#FFFFFF',
            boxShadow: `0 0 20px ${i % 3 === 0 ? '#FFD700' : i % 3 === 1 ? '#ED008C' : '#FFFFFF'}` 
          }}
        />
      ))}
      {Array.from({ length: 15 }).map((_, i) => (
        <motion.div
          key={`star-${i}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0], scale: [0.5, 1.5, 0.5] }}
          transition={{ duration: 2.5, repeat: Infinity, delay: i * 0.4 }}
          className="absolute"
          style={{ 
            top: `${Math.random() * 100}%`, 
            left: `${Math.random() * 100}%` 
          }}
        >
          <Star className="w-8 h-8 text-secondary fill-secondary blur-[1px]" />
        </motion.div>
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
  
  const processingLockRef = useRef(false);
  const winnerDialogTriggeredRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const prizesRef = useMemoFirebase(() => query(collection(db, 'prizes'), orderBy('rank', 'desc')), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'asc')), [db]);

  const { data: gameState } = useDoc(gameStateRef);
  const { data: employees } = useCollection<Employee>(employeesRef);
  const { data: prizes } = useCollection<Prize>(prizesRef);
  const { data: winners } = useCollection(winnersQuery);

  useEffect(() => {
    if (gameState === null && !isUserLoading) {
      setDocumentNonBlocking(gameStateRef, {
        isSpinning: false,
        showResult: false,
        triggerBy: '',
        currentWinnerId: '',
        mode: 'live',
        lastUpdate: Date.now()
      }, { merge: true });
    }
  }, [gameState, isUserLoading, gameStateRef]);

  const totalWinnersCount = winners?.length || 0;
  const totalParticipantsCount = employees?.length || 0;
  const availableEmployees = useMemo(() => employees?.filter(e => e.status === 'available') || [], [employees]);
  const availableCount = availableEmployees.length;
  
  const totalAwardCapacity = useMemo(() => {
    if (!prizes) return 0;
    return prizes.reduce((acc, p) => acc + (p.quantity || 0), 0);
  }, [prizes]);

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

  /** 
   * Official Sorting Logic:
   * 1. Priority by Prize Rank (1 is highest)
   * 2. Within same rank, sort by timestamp (earliest first)
   */
  const sortedWinners = useMemo(() => {
    if (!winners) return [];
    return [...winners].sort((a, b) => {
      const rankA = a.prizeRank ?? 999;
      const rankB = b.prizeRank ?? 999;
      if (rankA !== rankB) return rankA - rankB;
      return (a.timestamp || 0) - (b.timestamp || 0);
    });
  }, [winners]);

  const handlePickWinner = useCallback(async () => {
    if (!employees || !currentPrizeTier || processingLockRef.current) return;
    
    if (gameState?.currentWinnerId) {
      processingLockRef.current = true;
      return;
    }

    processingLockRef.current = true;

    const wonIds = new Set(winners?.map(w => w.employeeId) || []);
    const availablePool = employees.filter(e => e.status === 'available' && !wonIds.has(e.id));
    
    if (availablePool.length === 0) {
      toast({ variant: "destructive", title: "End of Pool", description: "No available employees left to spin." });
      updateDocumentNonBlocking(gameStateRef, { isSpinning: false, currentWinnerId: '' });
      processingLockRef.current = false;
      return;
    }

    const whitelist = currentPrizeTier.eligibleEmployeeIds || [];
    let eligiblePool = availablePool;

    if (whitelist.length > 0) {
      eligiblePool = availablePool.filter(e => whitelist.includes(e.id));
      
      if (eligiblePool.length === 0) {
        toast({ 
          variant: "destructive", 
          title: "Whitelist Violation", 
          description: `No eligible participants left for ${currentPrizeTier.name}. Please check Whitelist in Admin.` 
        });
        updateDocumentNonBlocking(gameStateRef, { isSpinning: false, currentWinnerId: '' });
        processingLockRef.current = false;
        return;
      }
    }

    const randomIndex = Math.floor(Math.random() * eligiblePool.length);
    const selectedWinnerId = eligiblePool[randomIndex].id;

    updateDocumentNonBlocking(gameStateRef, { 
      currentWinnerId: selectedWinnerId, 
      lastUpdate: Date.now() 
    });
  }, [employees, currentPrizeTier, gameStateRef, winners, gameState?.currentWinnerId, toast]);

  useEffect(() => {
    if (gameState?.isSpinning && !gameState?.currentWinnerId && !processingLockRef.current) {
      handlePickWinner();
    }
  }, [gameState?.isSpinning, gameState?.currentWinnerId, handlePickWinner]);

  const handleSpinFinish = useCallback(() => {
    if (gameState?.currentWinnerId && winnerDialogTriggeredRef.current !== gameState.currentWinnerId) {
      winnerDialogTriggeredRef.current = gameState.currentWinnerId;
      
      const winnerId = gameState.currentWinnerId;
      const winnerData = employees?.find(e => e.id === winnerId);

      if (winnerId && winnerData) {
        setCapturedWinner(winnerData);
        
        const winnerHistoryRef = doc(db, 'winners', winnerId);
        setDocumentNonBlocking(winnerHistoryRef, {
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
  }, [gameState?.currentWinnerId, gameStateRef, employees, db, currentPrizeTier]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (showWinnerDialog && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => (prev <= 0 ? 0 : prev - 1));
      }, 1000);
    }
    return () => { if (timer) clearInterval(timer); };
  }, [showWinnerDialog, countdown]);

  const closeWinnerDialog = () => {
    if (countdown > 0) return;
    
    updateDocumentNonBlocking(gameStateRef, { 
      currentWinnerId: '', 
      showResult: false, 
      triggerBy: '', 
      lastUpdate: Date.now() 
    });
    
    setShowWinnerDialog(false);
    setCapturedWinner(null);
    processingLockRef.current = false;
    winnerDialogTriggeredRef.current = null;
  };

  const handleReset = async () => {
    setIsResetting(true);
    try {
      // 1. Clear winners
      const winnersSnap = await getDocs(collection(db, 'winners'));
      winnersSnap.forEach((d) => deleteDocumentNonBlocking(doc(db, 'winners', d.id)));

      // 2. Reset employees status
      const employeesSnap = await getDocs(collection(db, 'employees'));
      employeesSnap.forEach((d) => updateDocumentNonBlocking(doc(db, 'employees', d.id), { status: 'available' }));

      // 3. Clear VIP usage
      const usageSnap = await getDocs(collection(db, 'vipUsage'));
      usageSnap.forEach((d) => deleteDocumentNonBlocking(doc(db, 'vipUsage', d.id)));

      // 4. Reset Game State
      setDocumentNonBlocking(gameStateRef, {
        isSpinning: false,
        showResult: false,
        triggerBy: '',
        currentWinnerId: '',
        mode: 'live',
        lastUpdate: Date.now()
      }, { merge: true });

      toast({ title: "Session Reset", description: "All data cleared successfully." });
    } catch (e) {
      toast({ variant: "destructive", title: "Reset Failed", description: "Error during system wipe." });
    } finally {
      setIsResetting(false);
    }
  };

  if (gameState === undefined) return (
    <div className="h-screen bg-background flex flex-col items-center justify-center gap-8">
      <div className="w-24 h-24 relative">
        <div className="absolute inset-0 bg-primary rounded-2xl blur-2xl opacity-40 animate-pulse" />
        <MytelPayLogo className="w-full h-full text-primary relative z-10 drop-shadow-[0_0_20px_rgba(237,0,140,0.6)]" />
      </div>
      <div className="font-bold text-primary animate-pulse uppercase tracking-[0.5em]">System Initializing...</div>
    </div>
  );

  return (
    <div className="h-screen bg-background text-foreground flex flex-col overflow-hidden">
      <Toaster />
      <header className="px-8 py-4 flex justify-between items-center border-b border-white/5 bg-black/60 backdrop-blur-3xl z-40 shrink-0">
        <div className="flex items-center gap-4 w-[300px]">
          <div className="w-14 h-14 relative shrink-0">
            <div className="absolute inset-0 bg-primary rounded-2xl blur-xl opacity-30 animate-pulse" />
            <MytelPayLogo className="w-full h-full relative z-10 drop-shadow-[0_0_15px_rgba(237,0,140,0.6)]" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tighter text-white uppercase italic leading-none">MytelPay Gala</h1>
            <p className="text-secondary font-bold tracking-[0.4em] uppercase text-[10px] mt-1">Ready to Spin</p>
          </div>
        </div>

        <div className="flex items-center gap-8 px-8 py-2 bg-white/5 border border-white/10 rounded-full backdrop-blur-xl">
          <div className="flex items-center gap-3 border-r border-white/10 pr-6">
            <BarChart3 className="w-4 h-4 text-secondary" />
            <span className="text-[11px] font-black uppercase tracking-widest text-white/60">
              Awards: <span className="text-secondary font-bold text-sm ml-1">{totalWinnersCount} / {totalAwardCapacity}</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Users className="w-4 h-4 text-primary" />
            <span className="text-[11px] font-black uppercase tracking-widest text-white/60">
              Pool: <span className="text-white font-bold text-sm ml-1">{availableCount} / {totalParticipantsCount}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4 w-[300px] justify-end">
          <Link href="/"><Button variant="ghost" size="sm" className="text-white/60 hover:text-white h-10 px-4 text-[10px] font-bold uppercase"><Home className="w-3 h-3 mr-2" />Home</Button></Link>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={isResetting} className="border-primary/20 text-[10px] font-bold uppercase h-10"><RefreshCcw className={`w-3 h-3 mr-2 ${isResetting ? 'animate-spin' : ''}`} />Reset</Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-card border-primary/20">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-primary uppercase font-black">Confirm Session Reset</AlertDialogTitle>
                <AlertDialogDescription className="text-white/60">This will wipe award history and restore all participants.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-white/5 border-white/10">Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleReset} className="bg-primary hover:bg-primary/90">Confirm</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 relative flex flex-col justify-center items-center overflow-hidden bg-[url('https://www.transparenttextures.com/patterns/stardust.png')]">
          <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-primary/10 pointer-events-none" />
          
          <div className="w-full max-w-6xl px-4 relative z-10">
            <SlotMachine 
              employees={employees || []} 
              isSpinning={gameState?.isSpinning || false} 
              winnerId={gameState?.currentWinnerId || ''} 
              onFinish={handleSpinFinish} 
            />
          </div>

          <div className="mt-12 text-center z-10">
             {isGalaComplete ? (
               <div className="flex flex-col items-center gap-6">
                <div className="text-4xl font-black italic uppercase text-secondary animate-pulse flex items-center gap-3">
                  <CheckCircle2 className="w-10 h-10" /> All Awards Presented
                </div>
                <Button 
                  onClick={() => setShowSummaryDialog(true)}
                  className="px-12 h-16 bg-secondary hover:bg-secondary/80 text-black font-black uppercase italic text-xl tracking-widest glow-gold rounded-2xl border-b-4 border-black/20"
                >
                  <Star className="w-6 h-6 mr-3 fill-black" /> Honor Awards
                </Button>
               </div>
             ) : (
               <div className="space-y-6">
                <div className="flex flex-col items-center gap-2">
                  <div className={cn(
                    "text-xl font-bold uppercase tracking-[0.6em] italic transition-all duration-500",
                    gameState?.isSpinning ? "text-primary animate-bounce" : "text-white/20 animate-pulse"
                  )}>
                    {gameState?.isSpinning ? "Spinning for Glory" : "Waiting for VIP Signal"}
                  </div>
                  {currentPrizeTier && (
                    <div className="px-8 py-2 bg-secondary/10 border-2 border-secondary/30 text-secondary rounded-full font-black uppercase text-xs tracking-widest glow-gold">
                      Current: {currentPrizeTier.icon} {currentPrizeTier.name}
                    </div>
                  )}
                </div>
               </div>
             )}
          </div>
        </section>

        <aside className="w-[420px] border-l border-white/5 bg-black/60 backdrop-blur-3xl flex flex-col">
          <div className="p-8 border-b border-white/5 bg-black/40 flex justify-between items-center">
            <div>
              <h2 className="text-xl font-black italic uppercase text-gold flex items-center gap-3"><Trophy className="w-6 h-6 text-secondary" /> Hall of Fame</h2>
              <p className="text-[9px] uppercase font-bold text-white/40 tracking-widest mt-1">
                {totalWinnersCount} / {totalParticipantsCount} Participants Won
              </p>
            </div>
            <div className="px-4 py-2 bg-secondary/20 rounded-xl text-secondary text-sm font-black shadow-[inset_0_0_10px_rgba(255,215,0,0.2)]">
              {totalWinnersCount}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            {/* Sorted Winners for Sidebar */}
            <SidebarWinners winners={sortedWinners} />
          </div>
        </aside>
      </main>

      {/* Winner Reveal Dialog */}
      <Dialog open={showWinnerDialog} onOpenChange={(open) => { if (!open) closeWinnerDialog(); }}>
        <DialogContent className="bg-card/95 border-secondary/50 shadow-[0_0_100px_rgba(247,148,29,0.2)] max-w-lg p-0 overflow-hidden border-2 rounded-[3rem] [&_button[aria-label='Close']]:hidden z-[100]">
          <DialogHeader className="p-6 border-b border-white/5 bg-primary/10">
            <DialogTitle className="text-2xl font-black italic uppercase text-white text-center tracking-tighter">Winner Revealed!</DialogTitle>
            <DialogDescription className="text-white/60 text-center font-bold uppercase tracking-widest text-[10px] mt-1">Gala Excellence Award</DialogDescription>
          </DialogHeader>
          <div className="relative p-8 flex flex-col items-center text-center">
            <div className="mb-6 flex flex-col items-center">
               <Trophy className="w-12 h-12 text-secondary mb-4 drop-shadow-[0_0_20px_rgba(247,148,29,0.5)] animate-bounce mx-auto" />
               <h2 className="text-3xl font-black italic uppercase text-white mb-4">CONGRATS!</h2>
               {currentPrizeTier && (
                 <div className="inline-flex items-center gap-6 px-10 py-4 bg-secondary text-black rounded-full font-black uppercase tracking-tighter glow-gold shadow-2xl scale-110 mb-2">
                   <span className="text-5xl drop-shadow-lg">{currentPrizeTier.icon}</span>
                   <span className="w-px h-10 bg-black/20" />
                   <span className="text-3xl italic drop-shadow-md">{(currentPrizeTier.valueMMK || 0).toLocaleString()} MMK</span>
                 </div>
               )}
            </div>
            <div className="flex flex-col items-center mt-6">
                <div className="relative w-48 h-48 rounded-[2rem] overflow-hidden border-4 border-primary/50 shadow-2xl mb-6 group">
                  {capturedWinner && (
                    <Image src={capturedWinner.imageUrl || "https://picsum.photos/seed/winner/400/400"} alt="Winner" fill className="object-cover group-hover:scale-110 transition-transform duration-700" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/40 to-transparent" />
                </div>
                
                {/* Enhanced Winner Name Section */}
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="flex flex-col items-center gap-2"
                >
                  <div className="flex items-center gap-3">
                    <MytelPayLogo className="w-8 h-8 drop-shadow-[0_0_10px_rgba(237,0,140,0.6)]" />
                    <h2 className="text-4xl font-black text-gold uppercase italic tracking-tighter drop-shadow-[0_0_25px_rgba(237,0,140,0.5)]">
                      {capturedWinner?.name}
                    </h2>
                  </div>
                  <div className="relative group/pill">
                    <div className="absolute inset-0 bg-primary/20 blur-md rounded-full opacity-0 group-hover/pill:opacity-100 transition-opacity" />
                    <div className="relative text-[10px] text-white/80 font-black uppercase tracking-[0.3em] bg-black/40 backdrop-blur-md border border-white/10 px-6 py-2 rounded-full shadow-2xl">
                      {capturedWinner?.department} <span className="text-primary mx-2">•</span> {capturedWinner?.title}
                    </div>
                  </div>
                </motion.div>
            </div>
            <div className="mt-10 w-full">
              <Button 
                onClick={closeWinnerDialog} 
                disabled={countdown > 0}
                className="w-full h-16 text-lg text-white font-black bg-primary glow-pink uppercase italic tracking-widest rounded-2xl gap-3 disabled:opacity-70 border-b-4 border-black/20 hover:translate-y-0.5 hover:border-b-2 transition-all"
              >
                {countdown > 0 ? (
                  <><Clock className="w-5 h-5 animate-spin" /> Wait {countdown}s</>
                ) : (
                  "Continue Celebration"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Final Summary Dialog */}
      <Dialog open={showSummaryDialog} onOpenChange={setShowSummaryDialog}>
        <DialogContent className="bg-[#0a0005] border-secondary/50 shadow-[0_0_200px_rgba(255,215,0,0.3)] max-w-[95vw] p-0 overflow-hidden border-2 rounded-[4rem] flex h-[92vh] z-[100] outline-none">
          <FireworksEffect />
          
          {/* Left Column: Header and Message */}
          <div className="w-[35%] flex flex-col border-r border-white/10 relative z-10 bg-black/40 backdrop-blur-md">
            <div className="p-12 flex-1 flex flex-col justify-center items-center text-center space-y-12">
               {/* Header with MytelPay Logo */}
               <DialogHeader className="space-y-6 flex flex-col items-center text-center sm:text-center">
                 <motion.div
                   animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
                   transition={{ duration: 4, repeat: Infinity }}
                   className="w-24 h-24"
                 >
                   <MytelPayLogo className="w-full h-full drop-shadow-[0_0_20px_rgba(237,0,140,0.6)]" />
                 </motion.div>
                 <DialogTitle className="text-6xl font-black italic uppercase text-white drop-shadow-[0_0_30px_rgba(255,215,0,0.6)] tracking-tighter leading-none">
                   GRAND GALA REVIEW
                 </DialogTitle>
                 <DialogDescription className="text-secondary font-black uppercase tracking-[0.4em] text-xl">
                   YEAR-END AWARDS 2025
                 </DialogDescription>
               </DialogHeader>

               {/* Message */}
               <motion.div 
                 initial={{ opacity: 0, y: 20 }}
                 animate={{ opacity: 1, y: 0 }}
                 className="pt-12 border-t border-white/10"
               >
                 <h2 className="text-white font-black italic text-4xl leading-tight drop-shadow-2xl tracking-tighter">
                   "Congratulations to <span className="text-secondary glow-gold">all winners!</span> Thank you to the Board of Directors and everyone for joining MytelPay in 2025. Looking forward to an even more amazing 2026!"
                 </h2>
               </motion.div>
            </div>
            
            <div className="p-8 border-t border-white/5 bg-black/40">
              <Button 
                onClick={() => setShowSummaryDialog(false)}
                className="w-full h-16 bg-white/5 border-2 border-white/20 hover:bg-white/10 text-white font-black uppercase italic tracking-[0.3em] rounded-full transition-all text-xs"
              >
                CLOSE REVIEW
              </Button>
            </div>
          </div>

          {/* Right Column: Winner List (Sorted by Rank & Sequence) */}
          <div className="flex-1 flex flex-col relative z-10 bg-black/20">
            <div className="p-10 border-b border-white/5 bg-white/5 flex justify-between items-center backdrop-blur-sm">
               <h3 className="text-2xl font-black italic uppercase text-secondary">Honor Roll</h3>
               <div className="px-6 py-2 bg-secondary/20 rounded-full border border-secondary/40 text-secondary font-black uppercase text-xs tracking-widest">
                 {winners?.length || 0} TOTAL WINNERS
               </div>
            </div>
            
            <ScrollArea className="flex-1 p-10">
               <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 pb-12">
                 {sortedWinners.map((winner: any) => {
                   const isGrandWinner = winner.prizeRank === 1;
                   return (
                     <motion.div 
                       key={winner.id} 
                       initial={{ opacity: 0, scale: 0.8 }}
                       whileInView={{ opacity: 1, scale: 1 }}
                       animate={isGrandWinner ? { scale: [1, 1.05, 1] } : {}}
                       transition={isGrandWinner ? { duration: 2, repeat: Infinity } : {}}
                       viewport={{ once: true }}
                       className={cn(
                         "flex flex-col items-center text-center group transition-all duration-300 p-6 rounded-[2.5rem] relative",
                         "hover:bg-primary/5 hover:shadow-[0_0_40px_rgba(237,0,140,0.35)]",
                         isGrandWinner && "animate-pulse shadow-[0_0_60px_rgba(255,215,0,0.2)]"
                       )}
                     >
                       {isGrandWinner && (
                         <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-secondary text-black px-4 py-1 rounded-full font-black text-[10px] uppercase italic flex items-center gap-2 shadow-2xl z-20">
                           <Crown className="w-3 h-3" /> Grand Winner
                         </div>
                       )}
                       <div className={cn(
                         "relative w-36 h-36 rounded-[2.5rem] overflow-hidden mb-5 transition-transform duration-500 shadow-2xl",
                         isGrandWinner ? "border-4 border-secondary group-hover:scale-110" : "group-hover:scale-110"
                       )}>
                          <Image src={winner.imageUrl || "https://picsum.photos/seed/default/200/200"} alt={winner.name} fill className="object-cover" />
                          {/* Prize Badge - Enlarged */}
                          <div className="absolute top-0 right-0 bg-secondary text-black w-14 h-14 flex items-center justify-center text-4xl rounded-bl-[1.5rem] font-black shadow-2xl z-10 border-l-2 border-b-2 border-black/10">
                            {winner.prizeIcon || '🎁'}
                          </div>
                       </div>
                       <h4 className={cn(
                         "font-black uppercase italic text-xl leading-tight w-full tracking-tighter truncate drop-shadow-xl",
                         isGrandWinner ? "text-secondary" : "text-white"
                       )}>
                         {winner.name}
                       </h4>
                     </motion.div>
                   );
                 })}
               </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(237, 0, 140, 0.4); border-radius: 10px; }
      `}</style>
    </div>
  );
}
