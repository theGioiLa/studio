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
import { RefreshCcw, AlertTriangle, Trophy, Home, X, CheckCircle2 } from 'lucide-react';
import { selectWinner } from '@/ai/flows/automated-winner-selection';
import Image from 'next/image';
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
  status: 'available' | 'won';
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

  // Cleanup orphaned spinning states on load to prevent auto-spin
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

  // Auto-seed mock data if empty
  useEffect(() => {
    async function checkAndSeed() {
      if (!user || !employees || employees.length > 0 || isLoadingEmployees) return;
      
      const mockEmployees = [
        { name: "Alice Nguyen", title: "Senior Developer", department: "IT", imageUrl: "https://picsum.photos/seed/1/400/500" },
        { name: "Bob Smith", title: "HR Manager", department: "HR", imageUrl: "https://picsum.photos/seed/2/400/500" },
        { name: "Charlie Lam", title: "Marketing Lead", department: "Marketing", imageUrl: "https://picsum.photos/seed/3/400/500" },
        { name: "Diana Prince", title: "Product Owner", department: "Product", imageUrl: "https://picsum.photos/seed/4/400/500" },
        { name: "Evan Wright", title: "Support Specialist", department: "Customer Care", imageUrl: "https://picsum.photos/seed/5/400/500" },
        { name: "Fiona Chen", title: "UI/UX Designer", department: "Design", imageUrl: "https://picsum.photos/seed/6/400/500" },
        { name: "George Kim", title: "Backend Engineer", department: "IT", imageUrl: "https://picsum.photos/seed/7/400/500" },
        { name: "Hannah Abbott", title: "Content Writer", department: "Marketing", imageUrl: "https://picsum.photos/seed/8/400/500" },
        { name: "Ivan Rossi", title: "Sales Executive", department: "Sales", imageUrl: "https://picsum.photos/seed/9/400/500" },
        { name: "Julia Roberts", title: "Data Analyst", department: "Operations", imageUrl: "https://picsum.photos/seed/10/400/500" },
        { name: "Kevin Hart", title: "Comms Director", department: "Communications", imageUrl: "https://picsum.photos/seed/11/400/500" },
        { name: "Laura Palmer", title: "Legal Counsel", department: "Legal", imageUrl: "https://picsum.photos/seed/12/400/500" },
        { name: "Michael Scott", title: "Regional Manager", department: "Sales", imageUrl: "https://picsum.photos/seed/13/400/500" },
        { name: "Pam Beesly", title: "Office Administrator", department: "Admin", imageUrl: "https://picsum.photos/seed/14/400/500" },
        { name: "Jim Halpert", title: "Account Manager", department: "Sales", imageUrl: "https://picsum.photos/seed/15/400/500" },
        { name: "Dwight Schrute", title: "Assistant Regional Manager", department: "Sales", imageUrl: "https://picsum.photos/seed/16/400/500" },
        { name: "Angela Martin", title: "Head of Accounting", department: "Finance", imageUrl: "https://picsum.photos/seed/17/400/500" },
        { name: "Oscar Martinez", title: "Accountant", department: "Finance", imageUrl: "https://picsum.photos/seed/18/400/500" },
        { name: "Kevin Malone", title: "Accountant", department: "Finance", imageUrl: "https://picsum.photos/seed/19/400/500" },
        { name: "Stanley Hudson", title: "Sales Rep", department: "Sales", imageUrl: "https://picsum.photos/seed/20/400/500" },
      ];

      for (const emp of mockEmployees) {
        const newEmpRef = doc(employeesRef);
        setDocumentNonBlocking(newEmpRef, { 
          ...emp, 
          id: newEmpRef.id, 
          status: 'available' 
        }, { merge: true });
      }
      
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

    checkAndSeed();
  }, [user, employees, isLoadingEmployees, employeesRef, gameStateRef]);

  // Lock participants when spin starts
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
    if (!user) return;
    setIsResetting(true);
    
    // Clear winners
    const winnersSnap = await getDocs(collection(db, 'winners'));
    winnersSnap.forEach(w => deleteDocumentNonBlocking(doc(db, 'winners', w.id)));
    
    // Reset employees
    employees?.forEach(employee => {
      if (employee.status !== 'available') {
        updateDocumentNonBlocking(doc(db, 'employees', employee.id), { status: 'available' });
      }
    });

    // Reset VIP usage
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
    setTimeout(() => setIsResetting(false), 1000);
    toast({ title: "Session Reset", description: "All awards history and VIP usage has been cleared." });
  }, [employees, db, gameStateRef, toast, user]);

  const handleProcessWinner = useCallback(async () => {
    // Mutex check to prevent double winners per spin
    if (isProcessingRef.current || (gameState?.lastUpdate && lastProcessedSpinRef.current === gameState.lastUpdate)) {
      return;
    }
    
    const participants = spinParticipants.length > 0 ? spinParticipants : (employeesRefInternal.current.filter(e => e.status === 'available'));
    
    if (participants.length === 0 || !user) {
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
        
        // Add to history
        const winnerHistoryRef = doc(collection(db, 'winners'));
        setDocumentNonBlocking(winnerHistoryRef, {
          id: winnerHistoryRef.id,
          employeeId: result.winnerId,
          name: winnerData.name,
          imageUrl: winnerData.imageUrl,
          title: winnerData.title,
          timestamp: Date.now(),
          prizeRank: winnersCountRef.current + 1
        }, { merge: true });

        // Update employee status
        const winnerRef = doc(db, 'employees', result.winnerId);
        updateDocumentNonBlocking(winnerRef, { status: 'won' });

        // Stop spin and set winner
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

  // Stable selection timer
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

  if (!gameState) return <div className="min-h-screen bg-background flex items-center justify-center font-bold text-primary animate-pulse uppercase tracking-widest">Initializing Gala System...</div>;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col overflow-hidden">
      <Toaster />
      
      <header className="p-8 flex justify-between items-center border-b border-white/5 bg-black/40 backdrop-blur-xl z-30">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 relative animate-float">
            <div className="absolute inset-0 bg-primary rounded-full blur-xl opacity-40" />
            <div className="w-full h-full border-2 border-primary rounded-full flex items-center justify-center font-black text-primary bg-black text-2xl">M</div>
          </div>
          <div>
            <h1 className="text-4xl font-black tracking-tighter text-white uppercase italic">Year-End Review & Awards</h1>
            <p className="text-secondary font-bold tracking-[0.4em] uppercase text-xs">MytelPay - PAY IT YOUR WAY</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="px-6 h-12 flex flex-col justify-center items-center border-x border-white/5">
             <div className="text-[10px] text-muted-foreground uppercase tracking-widest font-black">Awards Given</div>
             <div className="text-xl font-black text-white">{totalWinnersCount} / {GLOBAL_WINNER_LIMIT}</div>
          </div>

          <Link href="/">
            <Button 
              variant="ghost" 
              size="sm"
              className="text-white/60 hover:text-white hover:bg-white/10 text-xs font-bold uppercase tracking-widest h-12 px-6"
            >
              <Home className="w-4 h-4 mr-2" />
              Switch Role
            </Button>
          </Link>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={isResetting || isUserLoading}
                className="border-primary/20 hover:bg-primary/10 text-xs font-bold uppercase tracking-widest h-12 px-6"
              >
                <RefreshCcw className={`w-4 h-4 mr-2 ${isResetting ? 'animate-spin' : ''}`} />
                Reset Session
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-card border-primary/20">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-primary flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-secondary" />
                  Confirm Reset
                </AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground">
                  This will clear all winner history and reset the employees status. Are you sure?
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

          <div className="text-right ml-4">
            <div className="text-sm text-muted-foreground uppercase tracking-widest">Active Controller</div>
            <div className="flex items-center gap-2 justify-end">
               <div className={`w-3 h-3 rounded-full ${gameState.activeVip ? 'bg-green-500 shadow-[0_0_10px_green]' : 'bg-gray-700'}`} />
               <span className="font-bold text-white">{gameState.activeVip || 'Awaiting VIP...'}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 relative flex flex-col justify-center items-center">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/10 to-transparent pointer-events-none" />
          
          <div className="w-full max-w-6xl">
            <SlotMachine 
              employees={carouselEmployees} 
              isSpinning={gameState.isSpinning} 
              winnerId={gameState.currentWinnerId}
              onFinish={handleSpinFinish}
            />
          </div>

          <div className="mt-12 text-center z-10">
             {isGalaComplete ? (
                <div className="flex flex-col items-center gap-4">
                  <div className="text-5xl font-black italic uppercase tracking-tighter text-gold animate-pulse flex items-center gap-4">
                    <CheckCircle2 className="w-12 h-12 text-secondary" />
                    Gala Complete
                  </div>
                  <p className="text-muted-foreground uppercase tracking-[0.4em] text-sm">All {GLOBAL_WINNER_LIMIT} awards have been presented</p>
                </div>
             ) : gameState.isSpinning ? (
               <div className="flex flex-col items-center gap-4">
                 <div className="text-5xl font-black italic uppercase tracking-tighter text-secondary animate-bounce text-gold">Spinning...</div>
                 <div className="px-8 py-3 bg-primary/20 border-2 border-primary text-white rounded-full font-bold uppercase text-sm tracking-widest glow-pink">
                   Triggered by: {gameState.triggerBy || 'Admin'}
                 </div>
               </div>
             ) : (
               <div className="text-2xl font-bold text-white/30 uppercase tracking-[0.6em] italic">Press Spin on the Remote</div>
             )}
          </div>
        </section>

        <aside className="w-[420px] border-l border-white/5 bg-black/60 backdrop-blur-3xl overflow-y-auto">
          <div className="p-10">
            <h2 className="text-3xl font-black mb-10 flex items-center gap-4 italic uppercase">
              <Trophy className="w-8 h-8 text-secondary" />
              <span className="text-gold">Hall of Fame</span>
            </h2>
            <SidebarWinners winners={winners || []} />
          </div>
        </aside>
      </main>

      <footer className="h-20 bg-primary border-t-4 border-secondary/50 flex items-center px-10 text-white font-black text-sm tracking-[0.2em] uppercase">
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
          
          <div className="relative p-12 flex flex-col items-center text-center">
            <div className="absolute top-6 right-6 z-50">
               <Button variant="ghost" size="icon" onClick={closeWinnerDialog} className="text-white/40 hover:text-white rounded-full">
                 <X className="w-8 h-8" />
               </Button>
            </div>

            <div className="mb-6 flex flex-col items-center">
               <Trophy className="w-20 h-20 text-secondary mb-4 drop-shadow-[0_0_20px_rgba(255,215,0,0.6)] animate-bounce" />
               <h2 className="text-5xl font-black italic uppercase tracking-tighter text-white mb-2">
                 CONGRATULATIONS!
               </h2>
               <div className="text-secondary font-black tracking-[0.4em] uppercase text-sm">Winner {totalWinnersCount} of {GLOBAL_WINNER_LIMIT}</div>
            </div>

            {winningEmployee && (
              <div className="flex flex-col items-center">
                <div className="relative w-64 h-64 rounded-[3rem] overflow-hidden border-8 border-primary/50 mb-8 shadow-2xl scale-110">
                  <Image 
                    src={winningEmployee.imageUrl} 
                    alt={winningEmployee.name} 
                    fill 
                    className="object-cover"
                  />
                </div>
                
                <h2 className="text-5xl font-black text-gold uppercase italic tracking-tight mb-2">
                  {winningEmployee.name}
                </h2>
                <p className="text-xl text-white font-bold uppercase tracking-widest opacity-80 mb-1">
                  {winningEmployee.title}
                </p>
                <p className="text-sm text-primary font-black uppercase tracking-[0.3em]">
                  {winningEmployee.department} Department
                </p>
              </div>
            )}

            <div className="mt-12 w-full">
              <Button 
                onClick={closeWinnerDialog}
                className="w-full h-20 text-2xl font-black bg-primary hover:bg-primary/90 glow-pink uppercase italic tracking-widest rounded-2xl"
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
      `}</style>
    </div>
  );
}
