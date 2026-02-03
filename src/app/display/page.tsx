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
import { RefreshCcw, Home, Clock, Trophy, Users, CheckCircle2 } from 'lucide-react';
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
  const [countdown, setCountdown] = useState(0);
  
  const processingLockRef = useRef(false);
  const winnerDialogTriggeredRef = useRef<string | null>(null);
  const spinTimerRef = useRef<NodeJS.Timeout | null>(null);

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
  const { data: employees } = useCollection<Employee>(employeesRef);
  const { data: prizes } = useCollection<Prize>(prizesRef);
  const { data: winners } = useCollection(winnersQuery);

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

  // Spin lifecycle management
  useEffect(() => {
    if (gameState?.isSpinning && !gameState?.currentWinnerId && !processingLockRef.current) {
      processingLockRef.current = true;
      // Set a random duration between 6-8 seconds for a high-quality production feel
      const duration = 6000 + Math.random() * 2000;
      
      spinTimerRef.current = setTimeout(() => {
        handlePickWinner();
      }, duration);
    }

    return () => {
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
    };
  }, [gameState?.isSpinning, gameState?.currentWinnerId]);

  const handlePickWinner = useCallback(async () => {
    if (!employees || !currentPrizeTier) return;

    const availablePool = employees.filter(e => e.status === 'available');
    if (availablePool.length === 0) {
      updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
      processingLockRef.current = false;
      return;
    }

    const whitelist = currentPrizeTier.eligibleEmployeeIds || [];
    let eligiblePool = availablePool;

    if (whitelist.length > 0) {
      eligiblePool = availablePool.filter(e => whitelist.includes(e.id));
    }

    if (eligiblePool.length === 0) eligiblePool = availablePool;

    const randomIndex = Math.floor(Math.random() * eligiblePool.length);
    const selectedWinnerId = eligiblePool[randomIndex].id;

    // Sanity check before committing
    const currentDoc = await getDocs(query(collection(db, 'winners')));
    if (currentDoc.size >= totalAwardCapacity) {
      updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
      return;
    }

    updateDocumentNonBlocking(gameStateRef, { 
      isSpinning: false, 
      currentWinnerId: selectedWinnerId, 
      lastUpdate: Date.now() 
    });
  }, [employees, currentPrizeTier, gameStateRef, db, totalAwardCapacity]);

  const handleSpinFinish = useCallback(() => {
    if (gameState?.currentWinnerId && winnerDialogTriggeredRef.current !== gameState.currentWinnerId) {
      winnerDialogTriggeredRef.current = gameState.currentWinnerId;
      setCountdown(5);
      setShowWinnerDialog(true);
      updateDocumentNonBlocking(gameStateRef, { showResult: true, lastUpdate: Date.now() });
    }
  }, [gameState?.currentWinnerId, gameStateRef]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (showWinnerDialog && countdown > 0) {
      timer = setInterval(() => setCountdown(c => c - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [showWinnerDialog, countdown]);

  const closeWinnerDialog = () => {
    if (countdown > 0) return;
    
    const winnerId = gameState?.currentWinnerId;
    const winnerData = employees?.find(e => e.id === winnerId);

    if (winnerId && winnerData) {
      const winnerHistoryRef = doc(collection(db, 'winners'));
      setDocumentNonBlocking(winnerHistoryRef, {
        id: winnerHistoryRef.id,
        employeeId: winnerId,
        name: winnerData.name,
        imageUrl: winnerData.imageUrl,
        chibiImageUrl: winnerData.chibiImageUrl,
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
    processingLockRef.current = false;
  };

  const handleReset = useCallback(async () => {
    setIsResetting(true);
    try {
      const winnersSnap = await getDocs(collection(db, 'winners'));
      winnersSnap.forEach(w => deleteDocumentNonBlocking(doc(db, 'winners', w.id)));
      const employeesSnap = await getDocs(collection(db, 'employees'));
      employeesSnap.forEach(e => updateDocumentNonBlocking(doc(db, 'employees', e.id), { status: 'available' }));
      updateDocumentNonBlocking(gameStateRef, { 
        isSpinning: false, 
        showResult: false, 
        triggerBy: '', 
        currentWinnerId: '', 
        lastUpdate: Date.now() 
      });
      setShowWinnerDialog(false);
      processingLockRef.current = false;
      winnerDialogTriggeredRef.current = null;
      toast({ title: "Session Reset Successful" });
    } catch (err) {
      toast({ variant: "destructive", title: "Reset Failed" });
    } finally {
      setTimeout(() => setIsResetting(false), 1000);
    }
  }, [db, gameStateRef, toast]);

  const currentWinnerData = useMemo(() => {
    if (!employees || !gameState?.currentWinnerId) return null;
    return employees.find(e => e.id === gameState.currentWinnerId);
  }, [employees, gameState?.currentWinnerId]);

  if (!gameState) return <div className="h-screen bg-background flex items-center justify-center font-bold text-primary animate-pulse uppercase tracking-[0.5em]">System Loading...</div>;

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
          <Link href="/"><Button variant="ghost" size="sm" className="text-white/60 hover:text-white h-10 px-4 text-[10px] font-bold uppercase"><Home className="w-3 h-3 mr-2" />Home</Button></Link>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={isResetting} className="border-primary/20 text-[10px] font-bold uppercase h-10"><RefreshCcw className={`w-3 h-3 mr-2 ${isResetting ? 'animate-spin' : ''}`} />Reset</Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-card border-primary/20">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-primary uppercase font-black">Confirm Hard Reset</AlertDialogTitle>
                <AlertDialogDescription className="text-white/60">This will wipe all winner history and reset all participant statuses to available.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-white/5 border-white/10">Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleReset} className="bg-primary hover:bg-primary/90">Confirm Reset</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 relative flex flex-col justify-center items-center overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent pointer-events-none" />
          <div className="w-full max-w-6xl px-4">
            <SlotMachine employees={employees || []} isSpinning={gameState.isSpinning} winnerId={gameState.currentWinnerId} onFinish={handleSpinFinish} />
          </div>
          <div className="mt-8 text-center z-10">
             {isGalaComplete ? (
                <div className="text-4xl font-black italic uppercase text-secondary animate-pulse flex items-center gap-3"><CheckCircle2 className="w-8 h-8" /> Ceremony Complete</div>
             ) : gameState.isSpinning ? (
               <div className="flex flex-col items-center gap-3">
                 <div className="text-4xl font-black italic uppercase text-gold animate-bounce">System Spinning...</div>
                 <div className="px-6 py-2 bg-primary/20 border-2 border-primary text-white rounded-full font-bold uppercase text-[10px] glow-pink">Awarding: {currentPrizeTier?.name}</div>
               </div>
             ) : (
               <div className="flex flex-col items-center gap-2">
                <div className="text-xl font-bold text-white/20 uppercase tracking-[0.6em] italic animate-pulse">Waiting for VIP Signal</div>
                {currentPrizeTier && <div className="text-secondary font-black text-lg italic uppercase">{currentPrizeTier.icon} Next Up: {currentPrizeTier.name}</div>}
               </div>
             )}

             <div className="mt-8 flex items-center gap-3 px-6 py-3 bg-white/5 border border-white/10 rounded-full">
               <Users className="w-4 h-4 text-primary" />
               <span className="text-[12px] font-black uppercase tracking-widest text-white/60">
                 Remaining Pool: <span className="text-primary">{availableCount}</span> / {totalParticipantsCount} Participants
               </span>
             </div>
          </div>
        </section>

        <aside className="w-[380px] border-l border-white/5 bg-black/60 backdrop-blur-3xl flex flex-col">
          <div className="p-6 border-b border-white/5 bg-black/40 flex justify-between items-center">
            <h2 className="text-xl font-black italic uppercase text-gold flex items-center gap-3"><Trophy className="w-6 h-6 text-secondary" /> Hall of Fame</h2>
            <div className="px-3 py-1 bg-secondary/20 rounded-lg text-secondary text-[10px] font-black">{totalWinnersCount} / {totalAwardCapacity}</div>
          </div>
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar"><SidebarWinners winners={winners || []} /></div>
        </aside>
      </main>

      <Dialog open={showWinnerDialog} onOpenChange={(open) => { if (!open) closeWinnerDialog(); }}>
        <DialogContent className="bg-card/95 border-secondary/50 shadow-[0_0_100px_rgba(255,215,0,0.3)] max-w-2xl p-0 overflow-hidden border-4 rounded-[3rem] [&_button[aria-label='Close']]:hidden">
          <DialogHeader className="p-8 border-b border-white/5 bg-primary/10">
            <DialogTitle className="text-3xl font-black italic uppercase text-white text-center">Gala Winner Revealed!</DialogTitle>
            <DialogDescription className="text-white/60 text-center font-bold">The lottery system has successfully identified our newest award winner.</DialogDescription>
          </DialogHeader>
          <div className="relative p-10 flex flex-col items-center text-center">
            <div className="mb-6">
               <Trophy className="w-16 h-16 text-secondary mb-4 drop-shadow-[0_0_20px_rgba(255,215,0,0.6)] animate-bounce mx-auto" />
               <h2 className="text-4xl font-black italic uppercase text-white mb-2">CONGRATULATIONS!</h2>
               {currentPrizeTier && (
                 <div className="text-secondary font-black tracking-[0.3em] uppercase text-sm flex items-center justify-center gap-3">
                   <span>{currentPrizeTier.name} Winner</span>
                   <span className="px-3 py-1 bg-secondary/20 rounded-lg">{(currentPrizeTier.valueMMK || 0).toLocaleString()} MMK</span>
                 </div>
               )}
            </div>
            <div className="flex flex-col items-center">
                <div className="relative w-56 h-56 rounded-[2.5rem] overflow-hidden border-8 border-primary/50 shadow-2xl mb-6">
                  {currentWinnerData && (
                    <Image src={currentWinnerData.imageUrl} alt="Winner" fill className="object-cover" />
                  )}
                </div>
                <h2 className="text-4xl font-black text-gold uppercase italic mb-1">{currentWinnerData?.name}</h2>
                <p className="text-[10px] text-white/40 font-black uppercase tracking-[0.3em]">{currentWinnerData?.department} • {currentWinnerData?.title}</p>
            </div>
            <div className="mt-10 w-full">
              <Button 
                onClick={closeWinnerDialog} 
                disabled={countdown > 0}
                className="w-full h-16 text-xl text-white font-black bg-primary glow-pink uppercase italic tracking-widest rounded-2xl gap-3 disabled:opacity-70"
              >
                {countdown > 0 ? <><Clock className="w-6 h-6 animate-spin" /> Wait {countdown}s</> : "Continue Celebration"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(237, 0, 140, 0.3); border-radius: 10px; }
      `}</style>
    </div>
  );
}
