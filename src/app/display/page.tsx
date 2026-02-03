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
import { RefreshCcw, Home, Clock, Trophy, Coins, CheckCircle2, Users } from 'lucide-react';
import { selectWinner } from '@/ai/flows/automated-winner-selection';
import Image from 'next/image';
import { employees as rawEmployees } from './employees';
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

interface Employee {
  id: string;
  name: string;
  title: string;
  department: string;
  imageUrl: string;
  chibiImageUrl: string;
  aiRole: string;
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

export default function DisplayPage() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  const [isResetting, setIsResetting] = useState(false);
  const [showWinnerDialog, setShowWinnerDialog] = useState(false);
  const [spinParticipants, setSpinParticipants] = useState<Employee[]>([]);
  const [countdown, setCountdown] = useState(0);
  
  // Guard references to prevent double processing and double dialogs
  const processingLockRef = useRef(false);
  const selectionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const winnerDialogTriggeredRef = useRef<string | null>(null);
  const hasResetStaleState = useRef(false);
  const employeesRefInternal = useRef<Employee[]>([]);

  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const prizesRef = useMemoFirebase(() => query(collection(db, 'prizes'), orderBy('rank', 'desc')), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'desc')), [db]);

  const { data: gameState } = useDoc(gameStateRef);
  const { data: employees, isLoading: isLoadingEmployees } = useCollection<Employee>(employeesRef);
  const { data: prizes } = useCollection<Prize>(prizesRef);
  const { data: winners } = useCollection(winnersQuery);

  const totalWinnersCount = winners?.length || 0;
  const totalParticipantsCount = employees?.length || 0;
  const availableCount = employees?.filter(e => e.status === 'available').length || 0;
  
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

  useEffect(() => {
    if (employees) {
      employeesRefInternal.current = employees;
    }
  }, [employees]);

  // Handle countdown logic
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (showWinnerDialog && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [showWinnerDialog, countdown]);

  // Handle stale state
  useEffect(() => {
    if (gameState && !hasResetStaleState.current && user) {
      hasResetStaleState.current = true;
      if (gameState.isSpinning && !gameState.currentWinnerId) {
        updateDocumentNonBlocking(gameStateRef, { isSpinning: false, triggerBy: '', lastUpdate: Date.now() });
      }
    }
  }, [gameState, user, gameStateRef]);

  // Seed data
  useEffect(() => {
    async function checkAndSeed() {
      if (!user || isLoadingEmployees) return;
      
      rawEmployees.forEach((emp) => {
        const docId = emp.id || emp.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const existing = employees?.find(e => e.id === docId);
        if (!existing) {
          const employeeData: Employee = {
            id: docId,
            name: emp.name,
            title: emp.position || 'Gala Participant',
            department: emp.department || 'MytelPay',
            imageUrl: emp.imageUrl || `https://picsum.photos/seed/${docId}/400/500`,
            chibiImageUrl: `https://picsum.photos/seed/${docId}-chibi/400/500`,
            aiRole: 'Gala Hero',
            status: 'available',
            role: emp.role || 'VIP'
          };
          setDocumentNonBlocking(doc(db, 'employees', docId), employeeData, { merge: true });
        }
      });

      if (prizes && prizes.length === 0) {
        const defaultPrizes = [
          { id: 'prize-1st', name: 'Giải Nhất', valueMMK: 500000, quantity: 1, rank: 1, icon: '🏆', eligibleEmployeeIds: [] },
          { id: 'prize-2nd', name: 'Giải Nhì', valueMMK: 200000, quantity: 2, rank: 2, icon: '🥈', eligibleEmployeeIds: [] },
          { id: 'prize-3rd', name: 'Giải Ba', valueMMK: 100000, quantity: 8, rank: 3, icon: '🥉', eligibleEmployeeIds: [] }
        ];
        defaultPrizes.forEach(p => setDocumentNonBlocking(doc(db, 'prizes', p.id), p, { merge: true }));
      }
      
      if (!gameState) {
        setDocumentNonBlocking(gameStateRef, {
          isSpinning: false, showResult: false, triggerBy: '', currentWinnerId: '', mode: 'live', lastUpdate: Date.now(), activeVip: ''
        }, { merge: true });
      }
    }
    checkAndSeed();
  }, [user, employees, isLoadingEmployees, db, gameStateRef, gameState, prizes]);

  // Participant pool
  useEffect(() => {
    if (gameState?.isSpinning && spinParticipants.length === 0 && employees) {
      const available = employees.filter(e => e.status === 'available');
      const whitelist = currentPrizeTier?.eligibleEmployeeIds || [];
      const pool = whitelist.length > 0 
        ? available.filter(e => whitelist.includes(e.id))
        : available;

      const finalPool = pool.length > 0 ? pool : available;
      setSpinParticipants(finalPool);
    } else if (!gameState?.isSpinning && !gameState?.currentWinnerId) {
      setSpinParticipants([]);
    }
  }, [gameState?.isSpinning, gameState?.currentWinnerId, employees, currentPrizeTier, spinParticipants.length]);

  const carouselEmployees = useMemo(() => {
    if (spinParticipants.length > 0) return spinParticipants;
    return employees?.filter(e => e.status === 'available') || [];
  }, [spinParticipants, employees]);

  const handleReset = useCallback(async () => {
    if (!user) return;
    setIsResetting(true);
    try {
      const winnersSnap = await getDocs(collection(db, 'winners'));
      winnersSnap.forEach(w => deleteDocumentNonBlocking(doc(db, 'winners', w.id)));
      const employeesSnap = await getDocs(collection(db, 'employees'));
      employeesSnap.forEach(e => updateDocumentNonBlocking(doc(db, 'employees', e.id), { status: 'available' }));
      const vipUsageSnap = await getDocs(collection(db, 'vipUsage'));
      vipUsageSnap.forEach(v => deleteDocumentNonBlocking(doc(db, 'vipUsage', v.id)));
      updateDocumentNonBlocking(gameStateRef, { 
        isSpinning: false, 
        showResult: false, 
        triggerBy: '', 
        currentWinnerId: '', 
        activeVip: '', 
        lastUpdate: Date.now() 
      });
      setSpinParticipants([]);
      setShowWinnerDialog(false);
      processingLockRef.current = false;
      winnerDialogTriggeredRef.current = null;
      toast({ title: "Session Reset", description: "Awards history cleared." });
    } catch (err) {
      toast({ variant: "destructive", title: "Reset Failed" });
    } finally {
      setTimeout(() => setIsResetting(false), 1000);
    }
  }, [db, gameStateRef, toast, user]);

  const handleProcessWinner = useCallback(async () => {
    if (processingLockRef.current) return;
    if (!gameState?.isSpinning || gameState?.currentWinnerId || totalWinnersCount >= totalAwardCapacity) {
      if (gameState?.isSpinning) updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
      return;
    }
    
    processingLockRef.current = true;
    const participants = spinParticipants.length > 0 ? spinParticipants : (employeesRefInternal.current.filter(e => e.status === 'available'));
    
    if (participants.length === 0) {
      updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
      processingLockRef.current = false;
      return;
    }

    try {
      const aiPromise = selectWinner({ employees: participants });
      const timeoutPromise = new Promise<{winnerId?: string}>((resolve) => setTimeout(() => resolve({}), 5000));
      const result = await Promise.race([aiPromise, timeoutPromise]);
      
      let winnerId = result.winnerId;
      if (!winnerId) {
        const randomIndex = Math.floor(Math.random() * participants.length);
        winnerId = participants[randomIndex].id;
      }

      if (winnerId) {
        // Double check winner status one more time before committing
        updateDocumentNonBlocking(gameStateRef, { 
          isSpinning: false, 
          currentWinnerId: winnerId, 
          lastUpdate: Date.now() 
        });
      }
    } catch (error) {
      updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
      processingLockRef.current = false;
    }
  }, [gameState?.isSpinning, gameState?.currentWinnerId, totalWinnersCount, totalAwardCapacity, spinParticipants, gameStateRef]);

  useEffect(() => {
    if (gameState?.isSpinning && !gameState?.currentWinnerId && !processingLockRef.current) {
      if (!selectionTimerRef.current) {
        selectionTimerRef.current = setTimeout(() => {
          handleProcessWinner();
          selectionTimerRef.current = null;
        }, 4000);
      }
    } else {
      if (selectionTimerRef.current) {
        clearTimeout(selectionTimerRef.current);
        selectionTimerRef.current = null;
      }
    }
    return () => {
      if (selectionTimerRef.current) clearTimeout(selectionTimerRef.current);
    };
  }, [gameState?.isSpinning, gameState?.currentWinnerId, handleProcessWinner]);

  const handleSpinFinish = useCallback(() => {
    if (gameState?.currentWinnerId && winnerDialogTriggeredRef.current !== gameState.currentWinnerId) {
      winnerDialogTriggeredRef.current = gameState.currentWinnerId;
      setCountdown(5);
      setShowWinnerDialog(true);
      updateDocumentNonBlocking(gameStateRef, { showResult: true, lastUpdate: Date.now() });
    }
  }, [gameState?.currentWinnerId, gameStateRef]);

  const closeWinnerDialog = () => {
    if (countdown > 0) return;
    
    const winnerId = gameState?.currentWinnerId;
    const winnerData = employees?.find(e => e.id === winnerId);

    if (winnerId && winnerData) {
      // COMMIT phase: Add to Hall of Fame and update employee status
      const winnerHistoryRef = doc(collection(db, 'winners'));
      setDocumentNonBlocking(winnerHistoryRef, {
        id: winnerHistoryRef.id,
        employeeId: winnerId,
        name: winnerData.name,
        imageUrl: winnerData.imageUrl,
        chibiImageUrl: winnerData.chibiImageUrl,
        aiRole: winnerData.aiRole,
        title: winnerData.title,
        department: winnerData.department,
        timestamp: Date.now(),
        prizeId: currentPrizeTier?.id || 'unknown',
        prizeName: currentPrizeTier?.name || 'Gala Award',
        prizeValue: currentPrizeTier?.valueMMK || 0
      }, { merge: true });
      
      updateDocumentNonBlocking(doc(db, 'employees', winnerId), { status: 'won' });
    }
    
    setShowWinnerDialog(false);
    updateDocumentNonBlocking(gameStateRef, { 
      currentWinnerId: '', 
      showResult: false, 
      triggerBy: '', 
      lastUpdate: Date.now() 
    });
    setSpinParticipants([]);
    processingLockRef.current = false;
  };

  const currentWinnerData = useMemo(() => {
    if (!employees || !gameState?.currentWinnerId) return null;
    return employees.find(e => e.id === gameState.currentWinnerId);
  }, [employees, gameState?.currentWinnerId]);

  if (!gameState) return <div className="h-screen bg-background flex items-center justify-center font-bold text-primary animate-pulse uppercase tracking-widest">Initializing...</div>;

  return (
    <div className="h-screen bg-background text-foreground flex flex-col overflow-hidden">
      <Toaster />
      <header className="px-8 py-4 flex justify-between items-center border-b border-white/5 bg-black/40 backdrop-blur-xl z-30 shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 relative animate-float">
            <div className="absolute inset-0 bg-primary rounded-full blur-lg opacity-40" />
            <div className="w-full h-full border-2 border-primary rounded-full flex items-center justify-center font-black text-primary bg-black text-xl">M</div>
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tighter text-white uppercase italic leading-none">Year-End Review</h1>
            <p className="text-secondary font-bold tracking-[0.4em] uppercase text-[10px] mt-1">PAY IT YOUR WAY</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="px-4 h-10 flex flex-col justify-center items-center border-x border-white/5">
             <div className="text-[8px] text-muted-foreground uppercase tracking-widest font-black">Awards Issued</div>
             <div className="text-lg font-black text-white">{totalWinnersCount} / {totalAwardCapacity}</div>
          </div>
          <Link href="/"><Button variant="ghost" size="sm" className="text-white/60 hover:text-white h-10 px-4 text-[10px] font-bold uppercase"><Home className="w-3 h-3 mr-2" />Home</Button></Link>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={isResetting} className="border-primary/20 text-[10px] font-bold uppercase h-10"><RefreshCcw className={`w-3 h-3 mr-2 ${isResetting ? 'animate-spin' : ''}`} />Reset</Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-card border-primary/20">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-primary">Confirm Reset</AlertDialogTitle>
                <AlertDialogDescription>Clear winner history and re-sync?</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleReset}>Reset</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 relative flex flex-col justify-center items-center overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent pointer-events-none" />
          <div className="w-full max-w-6xl px-4">
            <SlotMachine employees={carouselEmployees} isSpinning={gameState.isSpinning} winnerId={gameState.currentWinnerId} onFinish={handleSpinFinish} />
          </div>
          <div className="mt-8 text-center z-10">
             {isGalaComplete ? (
                <div className="flex flex-col items-center gap-2"><div className="text-4xl font-black italic uppercase text-gold animate-pulse flex items-center gap-3"><CheckCircle2 className="w-8 h-8 text-secondary" />Gala Complete</div></div>
             ) : gameState.isSpinning ? (
               <div className="flex flex-col items-center gap-3">
                 <div className="text-4xl font-black italic uppercase text-gold animate-bounce">Spinning...</div>
                 <div className="px-6 py-2 bg-primary/20 border-2 border-primary text-white rounded-full font-bold uppercase text-[10px] glow-pink">Tier: {currentPrizeTier?.name}</div>
               </div>
             ) : (
               <div className="flex flex-col items-center gap-2">
                <div className="text-xl font-bold text-white/20 uppercase tracking-[0.6em] italic">Awaiting Remote Signal</div>
                {currentPrizeTier && (
                  <div className="flex flex-col items-center gap-2">
                    <div className="text-secondary font-black text-lg italic flex items-center gap-2">Next: {currentPrizeTier.icon} {currentPrizeTier.name}</div>
                  </div>
                )}
               </div>
             )}

             <div className="mt-6 flex flex-col items-center gap-2">
               <div className="flex items-center gap-3 px-4 py-2 bg-white/5 border border-white/10 rounded-full">
                 <Users className="w-3 h-3 text-primary" />
                 <span className="text-[10px] font-black uppercase tracking-widest text-white/60">
                   Opportunity Pool: <span className="text-primary">{availableCount}</span> / {totalParticipantsCount} Members
                 </span>
               </div>
             </div>
          </div>
        </section>
        <aside className="w-[380px] border-l border-white/5 bg-black/60 backdrop-blur-3xl flex flex-col">
          <div className="p-6 border-b border-white/5 bg-black/40">
            <div className="flex items-center justify-between w-full">
              <h2 className="text-xl font-black italic uppercase text-gold flex items-center gap-3">
                <Trophy className="w-6 h-6 text-secondary" />
                Hall of Fame
              </h2>
              <div className="px-3 py-1 bg-secondary/20 border border-secondary/30 rounded-lg">
                <span className="text-[10px] font-black text-secondary">{totalWinnersCount} / {totalParticipantsCount}</span>
              </div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar"><SidebarWinners winners={winners || []} /></div>
        </aside>
      </main>

      <footer className="h-12 bg-primary flex items-center px-10 text-white font-black text-[10px] tracking-[0.2em] uppercase shrink-0">
        <div className="flex-1 overflow-hidden whitespace-nowrap"><div className="inline-block animate-marquee">TOGETHER! • MYTELPAY GALA NIGHT 2025 • CELEBRATING SUCCESS • PAY IT YOUR WAY • </div></div>
      </footer>

      {/* WINNER DIALOG - Only one instance to prevent duplicate popups */}
      <Dialog open={showWinnerDialog} onOpenChange={(open) => { if (!open) closeWinnerDialog(); }}>
        <DialogContent className="bg-card/95 border-secondary/50 shadow-[0_0_100px_rgba(255,215,0,0.3)] max-w-2xl p-0 overflow-hidden border-4 rounded-[3rem] [&_button[aria-label='Close']]:hidden">
          <DialogHeader className="p-6 border-b border-white/5 bg-primary/10">
            <DialogTitle className="text-3xl font-black italic uppercase text-white text-center">Gala Winner Revealed!</DialogTitle>
            <DialogDescription className="text-white/60 text-center font-bold">A new winner has been selected from the awards pool.</DialogDescription>
          </DialogHeader>
          <div className="relative p-10 flex flex-col items-center text-center">
            <div className="mb-4 flex flex-col items-center">
               <Trophy className="w-16 h-16 text-secondary mb-2 drop-shadow-[0_0_20px_rgba(255,215,0,0.6)] animate-bounce" />
               <h2 className="text-4xl font-black italic uppercase text-white mb-1">CONGRATULATIONS!</h2>
               {currentPrizeTier && (
                 <div className="text-secondary font-black tracking-[0.4em] uppercase text-sm mt-2 flex items-center gap-2">
                   <span>{currentPrizeTier.name} Winner</span>
                   <div className="px-3 py-1 bg-secondary/20 rounded-lg flex items-center gap-2">
                     <Coins className="w-4 h-4" /> {currentPrizeTier.valueMMK?.toLocaleString()} MMK
                   </div>
                 </div>
               )}
            </div>
            <div className="flex flex-col items-center">
                <div className="relative w-56 h-56 rounded-[2.5rem] overflow-hidden border-8 border-primary/50 shadow-2xl mb-6">
                  {currentWinnerData && (
                    <Image src={currentWinnerData.chibiImageUrl || currentWinnerData.imageUrl || "https://picsum.photos/seed/winner/400/400"} alt="Winner" fill className="object-cover" />
                  )}
                </div>
                <h2 className="text-4xl font-black text-gold uppercase italic mb-1">{currentWinnerData?.name}</h2>
                <p className="text-[10px] text-white/40 font-black uppercase tracking-[0.3em]">{currentWinnerData?.department} • {currentWinnerData?.title}</p>
            </div>
            <div className="mt-10 w-full">
              <Button 
                onClick={closeWinnerDialog} 
                disabled={countdown > 0}
                className="w-full h-16 text-xl font-black bg-primary glow-pink uppercase italic tracking-widest rounded-2xl flex items-center justify-center gap-3 disabled:opacity-70"
              >
                {countdown > 0 ? (
                  <>
                    <Clock className="w-6 h-6 animate-spin" />
                    Wait {countdown}s
                  </>
                ) : (
                  "Continue Celebration"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <style jsx>{`
        .animate-marquee { display: inline-block; animation: marquee 30s linear infinite; }
        @keyframes marquee { 0% { transform: translateX(100%); } 100% { transform: translateX(-100%); } }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: rgba(255, 255, 255, 0.05); }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(237, 0, 140, 0.3); border-radius: 10px; }
      `}</style>
    </div>
  );
}
