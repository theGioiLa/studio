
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
import { RefreshCcw, Home, Clock, Trophy, Users } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
} from "@/components/ui/dialog";
import Image from 'next/image';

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

interface Winner {
  id: string;
  employeeId: string;
  name: string;
  imageUrl: string;
  title: string;
  department: string;
  timestamp: number;
  prizeId: string;
  prizeName: string;
  prizeIcon: string;
  prizeValue: number;
  prizeRank: number;
}

interface GameState {
  isSpinning: boolean;
  showResult: boolean;
  triggerBy: string;
  currentWinnerId: string;
  mode: string;
  activeVip: string | null;
  lastUpdate: number;
}

export default function DisplayPage() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  const [isResetting, setIsResetting] = useState(false);
  const [showWinnerDialog, setShowWinnerDialog] = useState(false);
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

  const { data: gameState } = useDoc<GameState>(gameStateRef);
  const { data: employees } = useCollection<Employee>(employeesRef);
  const { data: prizes } = useCollection<Prize>(prizesRef);
  const { data: winners } = useCollection<Winner>(winnersQuery);

  const totalWinnersCount = winners?.length || 0;
  const totalParticipantsCount = employees?.length || 0;
  
  const totalAwardCapacity = useMemo(() => prizes?.reduce((acc, p) => acc + (p.quantity || 0), 0) || 0, [prizes]);

  const currentPrizeTier = useMemo(() => {
    if (!prizes || prizes.length === 0) return null;
    
    // Calculate current tier based on total winners
    let count = 0;
    // Sort by rank descending (Rank 5, 4, 3, 2, 1) to award smaller prizes first
    const sorted = [...prizes].sort((a, b) => b.rank - a.rank);
    for (const p of sorted) {
      count += p.quantity;
      if (totalWinnersCount < count) return p;
    }
    return sorted[sorted.length - 1];
  }, [prizes, totalWinnersCount]);

  const handleSpinFinish = useCallback(() => {
    const spinKey = `${gameState?.currentWinnerId}-${gameState?.lastUpdate}`;
    if (gameState?.currentWinnerId && winnerDialogTriggeredRef.current !== spinKey) {
      winnerDialogTriggeredRef.current = spinKey;
      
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
      
      setDocumentNonBlocking(gameStateRef, { 
        isSpinning: false, 
        showResult: false, 
        triggerBy: '', 
        currentWinnerId: '', 
        mode: 'live', 
        activeVip: null, 
        lastUpdate: Date.now() 
      }, { merge: true });
      
      winnerDialogTriggeredRef.current = null;
      toast({ title: "Session Reset Successful" });
    } catch (err) {
      toast({ variant: "destructive", title: "Reset Failed" });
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
        <div className="flex items-center gap-4">
          <Link href="/">
            <Button variant="ghost" size="icon" className="hover:bg-white/10">
              <Home className="w-5 h-5 text-white/60" />
            </Button>
          </Link>
          <MytelPayLogo className="w-14 h-14 drop-shadow-[0_0_15px_rgba(237,0,140,0.6)]" />
          <div>
            <h1 className="text-2xl font-black text-white uppercase italic leading-none">MytelPay Gala</h1>
            <p className="text-secondary font-bold tracking-[0.4em] uppercase text-[10px] mt-1">Live Awards</p>
          </div>
        </div>

        <div className="flex items-center gap-12">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-secondary" />
            <div>
              <p className="text-[9px] font-black uppercase text-white/30 tracking-widest">Awards Delivered</p>
              <p className="text-sm font-black text-white italic">{totalWinnersCount} <span className="text-white/20">/</span> {totalAwardCapacity}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-primary" />
            <div>
              <p className="text-[9px] font-black uppercase text-white/30 tracking-widest">Total Participants</p>
              <p className="text-sm font-black text-white italic">{totalParticipantsCount}</p>
            </div>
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
                <AlertDialogCancel className="bg-white/5 border-white/10">Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleReset} className="bg-primary hover:bg-primary/90">Confirm</AlertDialogAction>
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
          <div className="p-8 border-b border-white/5 bg-black/40">
            <h2 className="text-xl font-black italic uppercase text-secondary flex items-center gap-3">
              <Trophy className="w-6 h-6" /> Hall of Fame
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            <SidebarWinners winners={winners || []} />
          </div>
        </aside>
      </main>

      <Dialog open={showWinnerDialog} onOpenChange={(open) => !open && closeWinnerDialog()}>
        <DialogContent className="bg-[#2D001C] border-secondary/40 shadow-[0_0_100px_rgba(237,0,140,0.2)] max-w-sm p-0 overflow-hidden border-2 rounded-[3rem] z-[100] outline-none">
          <DialogHeader className="p-4 border-b border-white/5 bg-[#4A002E]">
            <DialogTitle className="text-xl font-black italic uppercase text-white text-center">WINNER REVEALED!</DialogTitle>
          </DialogHeader>
          <div className="relative p-6 flex flex-col items-center">
            {/* Block 2: Prize info (on top) */}
            {currentPrizeTier && (
              <div className="relative flex items-center justify-center gap-4 px-4 py-3 bg-secondary text-black rounded-full font-black uppercase tracking-tighter mb-8 w-full h-12 shadow-xl">
                <span className="text-2xl">{currentPrizeTier.icon || '🎁'}</span>
                <div className="w-px h-6 bg-black/20" />
                <span className="text-lg italic">{(currentPrizeTier.valueMMK || 0).toLocaleString()} MMK</span>
              </div>
            )}
            
            {/* Block 1: Winner profile */}
            <div className="relative w-40 h-40 rounded-[2rem] overflow-hidden border-4 border-primary/40 mb-4 shadow-2xl">
              {capturedWinner && (
                <Image 
                  src={capturedWinner.imageUrl || "https://picsum.photos/seed/winner/400/400"} 
                  alt="Winner" 
                  fill 
                  className="object-cover" 
                  data-ai-hint="winner portrait"
                />
              )}
            </div>
            
            <div className="flex flex-col items-center gap-1 mb-6">
              <h2 className="text-2xl font-black text-secondary uppercase italic text-center drop-shadow-[0_0_10px_rgba(251,174,23,0.4)]">
                {capturedWinner?.name}
              </h2>
              <div className="text-[9px] text-white/90 font-black uppercase tracking-[0.2em] bg-black/40 px-6 py-1.5 rounded-full border border-white/10">
                {capturedWinner?.department}
              </div>
            </div>

            <Button onClick={closeWinnerDialog} disabled={countdown > 0} className="w-full h-14 text-sm text-white font-black bg-primary uppercase italic tracking-widest rounded-2xl border-b-4 border-black/20 active:translate-y-0.5 glow-pink">
              {countdown > 0 ? <><Clock className="w-4 h-4 animate-spin mr-2" /> {countdown}S</> : "CONTINUE CELEBRATION"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
