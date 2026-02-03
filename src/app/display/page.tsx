
'use client';

import { useEffect, useCallback, useState, useMemo } from 'react';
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
import { collection, doc, query, orderBy } from 'firebase/firestore';
import { SlotMachine } from '@/components/display/slot-machine';
import { SidebarWinners } from '@/components/display/sidebar-winners';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';
import { Button } from '@/components/ui/button';
import { RefreshCcw, AlertTriangle } from 'lucide-react';
import { selectWinner } from '@/ai/flows/automated-winner-selection';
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

interface Employee {
  id: string;
  name: string;
  title: string;
  department: string;
  imageUrl: string;
  status: 'available' | 'won';
}

export default function DisplayPage() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  const [isResetting, setIsResetting] = useState(false);
  
  // Stable list of employees for the carousel to prevent shifting during spin
  const [spinParticipants, setSpinParticipants] = useState<Employee[]>([]);

  // Ensure user is signed in anonymously to allow writes
  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  // Memoized references for hooks
  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'desc')), [db]);

  const { data: gameState } = useDoc(gameStateRef);
  const { data: employees, isLoading: isLoadingEmployees } = useCollection(employeesRef);
  const { data: winners } = useCollection(winnersQuery);

  // Capture current available employees when spin starts
  useEffect(() => {
    if (gameState?.isSpinning && spinParticipants.length === 0 && employees) {
      // Only include available ones at start
      const participants = employees.filter(e => e.status === 'available');
      setSpinParticipants(participants);
    } else if (!gameState?.isSpinning && !gameState?.currentWinnerId) {
      // Clear participants if not spinning and no winner is shown (ready for next)
      setSpinParticipants([]);
    }
  }, [gameState?.isSpinning, gameState?.currentWinnerId, employees, spinParticipants.length]);

  // If we have a winner and are not spinning, ensure that winner is in the display list
  const displayEmployees = useMemo(() => {
    if (gameState?.isSpinning) return spinParticipants;
    if (gameState?.currentWinnerId && employees) {
      // If we stopped, we might need the previous spin list but ensuring the winner is present
      // To keep it simple and smooth, if we have a winner, we show the list that was used during spin
      return spinParticipants.length > 0 ? spinParticipants : employees.filter(e => e.status === 'available' || e.id === gameState.currentWinnerId);
    }
    return employees?.filter(e => e.status === 'available') || [];
  }, [gameState?.isSpinning, gameState?.currentWinnerId, spinParticipants, employees]);

  // Seed data logic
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
        triggerBy: '',
        currentWinnerId: '',
        mode: 'live',
        lastUpdate: Date.now()
      }, { merge: true });
    }

    checkAndSeed();
  }, [user, employees, isLoadingEmployees, employeesRef, gameStateRef]);

  // Handle Reset logic
  const handleReset = useCallback(() => {
    if (!user) {
      toast({ variant: "destructive", title: "Authentication Error", description: "You must be signed in to reset the session." });
      return;
    }

    setIsResetting(true);

    // 1. Delete all winners
    winners?.forEach(winner => {
      deleteDocumentNonBlocking(doc(db, 'winners', winner.id));
    });

    // 2. Set all employees back to available
    employees?.forEach(employee => {
      if (employee.status !== 'available') {
        updateDocumentNonBlocking(doc(db, 'employees', employee.id), { status: 'available' });
      }
    });

    // 3. Reset game state
    updateDocumentNonBlocking(gameStateRef, {
      isSpinning: false,
      triggerBy: '',
      currentWinnerId: '',
      activeVip: '',
      lastUpdate: Date.now()
    });

    setSpinParticipants([]);
    setTimeout(() => setIsResetting(false), 1000);

    toast({
      title: "Session Reset Successful",
      description: "Leaderboard cleared and all participants are back in the pool.",
    });
  }, [winners, employees, db, gameStateRef, toast, user]);

  // Handle winner processing logic
  const handleProcessWinner = useCallback(async () => {
    if (!employees || !user) return;

    try {
      // Use the actual current employee list for GenAI to pick from available ones
      const result = await selectWinner({ employees });

      if (result.winnerId) {
        const winnerData = employees.find(e => e.id === result.winnerId);
        if (!winnerData) return;

        // Record in winner history
        const winnerHistoryRef = doc(collection(db, 'winners'));
        setDocumentNonBlocking(winnerHistoryRef, {
          id: winnerHistoryRef.id,
          employeeId: result.winnerId,
          name: winnerData.name,
          imageUrl: winnerData.imageUrl,
          title: winnerData.title,
          timestamp: Date.now(),
          prizeRank: 'Employee Award 2025'
        }, { merge: true });

        // Update employee status to 'won'
        const winnerRef = doc(db, 'employees', result.winnerId);
        updateDocumentNonBlocking(winnerRef, { status: 'won' });

        // Signal completion to all clients
        updateDocumentNonBlocking(gameStateRef, {
          isSpinning: false,
          currentWinnerId: result.winnerId,
          lastUpdate: Date.now()
        });
      } else {
        toast({
          variant: "destructive",
          title: "Selection Failed",
          description: result.reason || "Could not select a winner.",
        });
        updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
      }
    } catch (error) {
      updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
    }
  }, [employees, db, gameStateRef, toast, user]);

  // Monitor spinning state to trigger winner processing after 5 seconds
  useEffect(() => {
    if (gameState?.isSpinning) {
      const timer = setTimeout(() => {
        handleProcessWinner();
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [gameState?.isSpinning, handleProcessWinner]);

  if (!gameState) return <div className="min-h-screen bg-background flex items-center justify-center font-bold text-primary animate-pulse">Initializing Gala Experience...</div>;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col overflow-hidden">
      <Toaster />
      
      <header className="p-8 flex justify-between items-center border-b border-white/5 bg-black/20 backdrop-blur-md z-30">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 relative">
            <div className="absolute inset-0 bg-primary rounded-full animate-pulse opacity-20" />
            <div className="w-full h-full border-2 border-primary rounded-full flex items-center justify-center font-black text-primary">M</div>
          </div>
          <div>
            <h1 className="text-4xl font-black tracking-tighter text-white uppercase italic">Year End Employee Awards 2025</h1>
            <p className="text-primary font-medium tracking-widest uppercase text-xs opacity-80">MytelPay Interactive Lucky Draw</p>
          </div>
        </div>
        <div className="flex items-center gap-8">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={isResetting || isUserLoading}
                className="border-primary/20 hover:bg-primary/10 text-xs font-bold uppercase tracking-widest h-12 px-6"
              >
                <RefreshCcw className={`w-4 h-4 mr-2 ${isResetting ? 'animate-spin' : ''}`} />
                {isResetting ? 'Resetting...' : 'Reset Session'}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-card border-primary/20">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-primary flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-secondary" />
                  Confirm Hard Reset
                </AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground">
                  This action will permanently delete all records from the Hall of Fame and reset all participant statuses to "Available". This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-transparent border-white/10 hover:bg-white/5">Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleReset} className="bg-primary hover:bg-primary/90">
                  Yes, Reset Everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <div className="text-right">
            <div className="text-sm text-muted-foreground uppercase tracking-widest">VIP Remote Status</div>
            <div className="flex items-center gap-2 justify-end">
               <div className={`w-3 h-3 rounded-full ${gameState.activeVip ? 'bg-green-500 shadow-[0_0_10px_green]' : 'bg-gray-700'}`} />
               <span className="font-bold">{gameState.activeVip || 'Waiting for VIP...'}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 relative flex flex-col justify-center items-center">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent pointer-events-none" />
          
          <div className="w-full max-w-6xl">
            <SlotMachine 
              employees={displayEmployees} 
              isSpinning={gameState.isSpinning} 
              winnerId={gameState.currentWinnerId}
            />
          </div>

          <div className="mt-12 text-center z-10">
             {gameState.isSpinning ? (
               <div className="flex flex-col items-center gap-4">
                 <div className="text-4xl font-black italic uppercase tracking-tighter text-secondary animate-bounce">Spinning...</div>
                 <div className="px-6 py-2 bg-secondary/20 border border-secondary text-secondary rounded-full font-bold uppercase text-sm tracking-widest">
                   Triggered by: {gameState.triggerBy || 'System'}
                 </div>
               </div>
             ) : (
               <div className="text-2xl font-bold text-white/40 uppercase tracking-[0.4em]">Waiting for Spin</div>
             )}
          </div>
        </section>

        <aside className="w-[400px] border-l border-white/5 bg-black/40 backdrop-blur-3xl overflow-y-auto">
          <div className="p-8">
            <h2 className="text-2xl font-bold mb-8 flex items-center gap-3">
              <span className="text-primary text-3xl italic font-black">2025</span> Hall of Fame
            </h2>
            <SidebarWinners winners={winners || []} />
          </div>
        </aside>
      </main>

      <footer className="h-16 bg-primary border-t border-primary/20 flex items-center px-8 text-white font-bold text-sm tracking-widest uppercase">
        <div className="flex-1 overflow-hidden whitespace-nowrap">
          <div className="inline-block animate-marquee">
            Lucky Draw Live • Happy New Year 2025 • Celebrate Success • MytelPay Community • Winner Announcement Ongoing • 
          </div>
        </div>
      </footer>

      <style jsx>{`
        .animate-marquee {
          display: inline-block;
          animation: marquee 20s linear infinite;
        }
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
      `}</style>
    </div>
  );
}
