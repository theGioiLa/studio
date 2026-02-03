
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
import { RefreshCcw, AlertTriangle, Trophy, Home, X, CheckCircle2, Sparkles } from 'lucide-react';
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

const GLOBAL_WINNER_LIMIT = 15;

export default function DisplayPage() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  const [isResetting, setIsResetting] = useState(false);
  const [showWinnerDialog, setShowWinnerDialog] = useState(false);
  const [spinParticipants, setSpinParticipants] = useState<Employee[]>([]);
  
  const isProcessingRef = useRef(false);
  const lastProcessedSpinRef = useRef<number | null>(null);
  const hasResetStaleState = useRef(false);
  const employeesRefInternal = useRef<Employee[]>([]);
  const winnersCountRef = useRef(0);

  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'desc')), [db]);

  const { data: gameState } = useDoc(gameStateRef);
  const { data: employees, isLoading: isLoadingEmployees } = useCollection(employeesRef);
  const { data: winners } = useCollection(winnersQuery);

  const totalWinnersCount = winners?.length || 0;
  const isGalaComplete = totalWinnersCount >= GLOBAL_WINNER_LIMIT;

  useEffect(() => {
    if (employees) {
      employeesRefInternal.current = employees;
    }
  }, [employees]);

  useEffect(() => {
    if (winners) {
      winnersCountRef.current = winners.length;
    }
  }, [winners]);

  const winningEmployee = useMemo(() => {
    if (!gameState?.currentWinnerId || !employees) return null;
    return employees.find(e => e.id === gameState.currentWinnerId);
  }, [gameState?.currentWinnerId, employees]);

  useEffect(() => {
    if (gameState && !hasResetStaleState.current && user) {
      hasResetStaleState.current = true;
      if (gameState.isSpinning && !gameState.currentWinnerId) {
        updateDocumentNonBlocking(gameStateRef, {
          isSpinning: false,
          triggerBy: '',
          lastUpdate: Date.now()
        });
      }
    }
  }, [gameState, user, gameStateRef]);

  useEffect(() => {
    async function checkAndSeed() {
      if (!user || isLoadingEmployees) return;
      
      rawEmployees.forEach((emp) => {
        const docId = emp.id || emp.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const existing = employees?.find(e => e.id === docId);
        
        // If not existing OR missing the new Chibi field, we re-seed it
        if (!existing || !existing.chibiImageUrl) {
          const employeeData: Employee = {
            id: docId,
            name: emp.name,
            title: emp.position || 'Gala Participant',
            department: emp.department || 'MytelPay',
            imageUrl: emp.imageUrl || existing?.imageUrl || `https://picsum.photos/seed/${docId}/400/500`,
            chibiImageUrl: `https://picsum.photos/seed/${docId}-chibi/400/500`, // Default chibi
            aiRole: 'Gala Hero', // Default AI role
            status: existing?.status || 'available',
            role: emp.role || 'VIP'
          };
          setDocumentNonBlocking(doc(db, 'employees', docId), employeeData, { merge: true });
        }
      });
      
      if (!gameState) {
        setDocumentNonBlocking(gameStateRef, {
          isSpinning: false,
          showResult: false,
          triggerBy: '',
          currentWinnerId: '',
          mode: 'live',
          lastUpdate: Date.now(),
          activeVip: ''
        }, { merge: true });
      }
    }

    checkAndSeed();
  }, [user, employees, isLoadingEmployees, db, gameStateRef, gameState]);

  useEffect(() => {
    if (gameState?.isSpinning && spinParticipants.length === 0 && employees) {
      const available = employees.filter(e => e.status === 'available');
      if (available.length > 0) {
        setSpinParticipants(available);
      }
    } else if (!gameState?.isSpinning && !gameState?.currentWinnerId) {
      setSpinParticipants([]);
    }
  }, [gameState?.isSpinning, gameState?.currentWinnerId, employees]);

  const carouselEmployees = useMemo(() => {
    if (spinParticipants.length > 0) return spinParticipants;
    return employees?.filter(e => e.status === 'available') || [];
  }, [spinParticipants, employees]);

  const handleReset = useCallback(async () => {
    if (!user) {
      toast({ variant: "destructive", title: "Wait", description: "Authenticating system..." });
      return;
    }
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
      isProcessingRef.current = false;
      lastProcessedSpinRef.current = null;
      toast({ title: "Session Reset", description: "All data has been cleared and synchronized." });
    } catch (err) {
      toast({ variant: "destructive", title: "Reset Failed", description: "Permission denied or network error." });
    } finally {
      setTimeout(() => setIsResetting(false), 1000);
    }
  }, [db, gameStateRef, toast, user]);

  const handleProcessWinner = useCallback(async () => {
    if (!user || isProcessingRef.current || (gameState?.lastUpdate && lastProcessedSpinRef.current === gameState.lastUpdate)) {
      return;
    }
    
    const participants = spinParticipants.length > 0 ? spinParticipants : (employeesRefInternal.current.filter(e => e.status === 'available'));
    
    if (participants.length === 0) {
      updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
      return;
    }
    
    isProcessingRef.current = true;
    lastProcessedSpinRef.current = gameState?.lastUpdate || null;

    try {
      const result = await selectWinner({ employees: participants });
      if (result.winnerId) {
        const winnerData = participants.find(e => e.id === result.winnerId);
        if (!winnerData) {
            isProcessingRef.current = false;
            return;
        }
        
        const winnerHistoryRef = doc(collection(db, 'winners'));
        setDocumentNonBlocking(winnerHistoryRef, {
          id: winnerHistoryRef.id,
          employeeId: result.winnerId,
          name: winnerData.name,
          imageUrl: winnerData.imageUrl,
          chibiImageUrl: winnerData.chibiImageUrl,
          aiRole: winnerData.aiRole,
          title: winnerData.title,
          timestamp: Date.now(),
          prizeRank: winnersCountRef.current + 1
        }, { merge: true });

        updateDocumentNonBlocking(doc(db, 'employees', result.winnerId), { status: 'won' });

        updateDocumentNonBlocking(gameStateRef, {
          isSpinning: false,
          currentWinnerId: result.winnerId,
          lastUpdate: Date.now()
        });
      } else {
        updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
        isProcessingRef.current = false;
      }
    } catch (error) {
      updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
      isProcessingRef.current = false;
    }
  }, [db, gameStateRef, user, spinParticipants, gameState?.lastUpdate]);

  useEffect(() => {
    if (gameState?.isSpinning && !gameState?.currentWinnerId && !isProcessingRef.current) {
      const timer = setTimeout(() => {
        if (!isProcessingRef.current) {
           handleProcessWinner();
        }
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [gameState?.isSpinning, gameState?.currentWinnerId, handleProcessWinner]);

  const handleSpinFinish = useCallback(() => {
    if (gameState?.currentWinnerId) {
      setShowWinnerDialog(true);
      updateDocumentNonBlocking(gameStateRef, {
        showResult: true,
        lastUpdate: Date.now()
      });
      setTimeout(() => { isProcessingRef.current = false; }, 1000);
    }
  }, [gameState?.currentWinnerId, gameStateRef]);

  const closeWinnerDialog = () => {
    setShowWinnerDialog(false);
    updateDocumentNonBlocking(gameStateRef, {
      currentWinnerId: '',
      showResult: false,
      triggerBy: '',
      lastUpdate: Date.now()
    });
    setSpinParticipants([]);
    isProcessingRef.current = false;
  };

  if (!gameState) return <div className="h-screen bg-background flex items-center justify-center font-bold text-primary animate-pulse uppercase tracking-widest">Initializing Gala System...</div>;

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
            <h1 className="text-2xl font-black tracking-tighter text-white uppercase italic leading-none">Year-End Review & Awards</h1>
            <p className="text-secondary font-bold tracking-[0.4em] uppercase text-[10px] mt-1">MytelPay - PAY IT YOUR WAY</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="px-4 h-10 flex flex-col justify-center items-center border-x border-white/5">
             <div className="text-[8px] text-muted-foreground uppercase tracking-widest font-black">Awards Given</div>
             <div className="text-lg font-black text-white">{totalWinnersCount} / {GLOBAL_WINNER_LIMIT}</div>
          </div>

          <Link href="/">
            <Button 
              variant="ghost" 
              size="sm"
              className="text-white/60 hover:text-white hover:bg-white/10 text-[10px] font-bold uppercase tracking-widest h-10 px-4"
            >
              <Home className="w-3 h-3 mr-2" />
              Switch
            </Button>
          </Link>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={isResetting || isUserLoading}
                className="border-primary/20 hover:bg-primary/10 text-[10px] font-bold uppercase tracking-widest h-10 px-4"
              >
                <RefreshCcw className={`w-3 h-3 mr-2 ${isResetting ? 'animate-spin' : ''}`} />
                Reset
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-card border-primary/20">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-primary flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-secondary" />
                  Confirm Reset
                </AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground">
                  This will clear winner history and re-sync employee data. Are you sure?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-transparent border-white/10 hover:bg-white/5 font-bold">Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleReset} className="bg-primary hover:bg-primary/90 font-bold">
                  Proceed Reset
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <div className="text-right ml-2">
            <div className="text-[8px] text-muted-foreground uppercase tracking-widest">Active VIP</div>
            <div className="flex items-center gap-2 justify-end">
               <div className={`w-2 h-2 rounded-full ${gameState.activeVip ? 'bg-green-500 shadow-[0_0_8px_green]' : 'bg-gray-700'}`} />
               <span className="font-bold text-white text-xs">{gameState.activeVip || 'Awaiting...'}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 relative flex flex-col justify-center items-center overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent pointer-events-none" />
          
          <div className="w-full max-w-6xl px-4">
            <SlotMachine 
              employees={carouselEmployees} 
              isSpinning={gameState.isSpinning} 
              winnerId={gameState.currentWinnerId}
              onFinish={handleSpinFinish}
            />
          </div>

          <div className="mt-8 text-center z-10 shrink-0">
             {isGalaComplete ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="text-4xl font-black italic uppercase tracking-tighter text-gold animate-pulse flex items-center gap-3">
                    <CheckCircle2 className="w-8 h-8 text-secondary" />
                    Gala Complete
                  </div>
                  <p className="text-muted-foreground uppercase tracking-[0.4em] text-[10px]">All {GLOBAL_WINNER_LIMIT} awards have been presented</p>
                </div>
             ) : gameState.isSpinning ? (
               <div className="flex flex-col items-center gap-3">
                 <div className="text-4xl font-black italic uppercase tracking-tighter text-gold animate-bounce">Spinning...</div>
                 <div className="px-6 py-2 bg-primary/20 border-2 border-primary text-white rounded-full font-bold uppercase text-[10px] tracking-widest glow-pink">
                   Triggered by: {gameState.triggerBy || 'Admin'}
                 </div>
               </div>
             ) : (
               <div className="text-xl font-bold text-white/20 uppercase tracking-[0.6em] italic">Press Spin on the Remote</div>
             )}
          </div>
        </section>

        <aside className="w-[380px] border-l border-white/5 bg-black/60 backdrop-blur-3xl flex flex-col">
          <div className="p-6 border-b border-white/5 bg-black/40">
            <h2 className="text-xl font-black flex items-center gap-3 italic uppercase">
              <Trophy className="w-6 h-6 text-secondary" />
              <span className="text-gold">Hall of Fame</span>
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <SidebarWinners winners={winners || []} />
          </div>
        </aside>
      </main>

      <footer className="h-12 bg-primary border-t-2 border-secondary/50 flex items-center px-10 text-white font-black text-[10px] tracking-[0.2em] uppercase shrink-0">
        <div className="flex-1 overflow-hidden whitespace-nowrap">
          <div className="inline-block animate-marquee">
            TOGETHER! • SLAY BAR & GRILL • NO.1, MOE KAUNG RD, YANKIN TOWNSHIP, YANGON • FEBRUARY 04, 2026 • CELEBRATING SUCCESS • MYTELPAY GALA NIGHT • 
          </div>
        </div>
      </footer>

      <Dialog open={showWinnerDialog} onOpenChange={setShowWinnerDialog}>
        <DialogContent className="bg-card/95 border-secondary/50 shadow-[0_0_100px_rgba(255,215,0,0.3)] max-w-2xl p-0 overflow-hidden border-4 rounded-[3rem]">
          <DialogHeader className="sr-only">
            <DialogTitle>Winner Celebration</DialogTitle>
            <DialogDescription>A celebratory reveal of the lucky draw winner.</DialogDescription>
          </DialogHeader>
          <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-secondary/10 pointer-events-none" />
          
          <div className="relative p-10 flex flex-col items-center text-center">
            <div className="absolute top-6 right-6 z-50">
               <Button variant="ghost" size="icon" onClick={closeWinnerDialog} className="text-white/40 hover:text-white rounded-full">
                 <X className="w-6 h-6" />
               </Button>
            </div>

            <div className="mb-4 flex flex-col items-center">
               <Trophy className="w-16 h-16 text-secondary mb-2 drop-shadow-[0_0_20px_rgba(255,215,0,0.6)] animate-bounce" />
               <h2 className="text-4xl font-black italic uppercase tracking-tighter text-white mb-1">
                 CONGRATULATIONS!
               </h2>
               <div className="text-secondary font-black tracking-[0.4em] uppercase text-[10px]">Winner {totalWinnersCount} of {GLOBAL_WINNER_LIMIT}</div>
            </div>

            {winningEmployee && (
              <div className="flex flex-col items-center">
                <div className="relative flex items-center justify-center mb-8">
                  {/* Photo Swap Effect Container */}
                  <div className="relative w-56 h-56 rounded-[2.5rem] overflow-hidden border-8 border-primary/50 shadow-2xl animate-pulse">
                    <Image 
                      src={winningEmployee.chibiImageUrl || winningEmployee.imageUrl} 
                      alt={winningEmployee.name} 
                      fill 
                      className="object-cover"
                    />
                  </div>
                  <div className="absolute -bottom-4 -right-4 bg-secondary text-black font-black p-3 rounded-2xl border-4 border-card shadow-lg flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    <span className="text-[10px] uppercase italic tracking-tighter">AI CHIBI</span>
                  </div>
                </div>
                
                <h2 className="text-4xl font-black text-gold uppercase italic tracking-tight mb-1">
                  {winningEmployee.name}
                </h2>
                <div className="flex items-center gap-2 mb-2">
                  <div className="px-3 py-1 bg-white/5 rounded-full border border-white/10 text-[9px] font-black uppercase tracking-widest text-muted-foreground">
                    {winningEmployee.title}
                  </div>
                  <div className="px-3 py-1 bg-primary/10 rounded-full border border-primary/20 text-[9px] font-black uppercase tracking-widest text-primary italic">
                    {winningEmployee.aiRole || 'AI World Hero'}
                  </div>
                </div>
                <p className="text-[10px] text-white/40 font-black uppercase tracking-[0.3em] mt-1">
                  {winningEmployee.department} Department
                </p>
              </div>
            )}

            <div className="mt-10 w-full">
              <Button 
                onClick={closeWinnerDialog}
                className="w-full h-16 text-xl font-black bg-primary hover:bg-primary/90 glow-pink uppercase italic tracking-widest rounded-2xl"
              >
                Close & Continue
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <style jsx>{`
        .animate-marquee {
          display: inline-block;
          animation: marquee 30s linear infinite;
        }
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(237, 0, 140, 0.3);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(237, 0, 140, 0.5);
        }
      `}</style>
    </div>
  );
}
