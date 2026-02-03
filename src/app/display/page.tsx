
'use client';

import { useEffect, useCallback } from 'react';
import { 
  useFirestore, 
  useDoc, 
  useCollection, 
  useMemoFirebase,
  updateDocumentNonBlocking,
  addDocumentNonBlocking,
  setDocumentNonBlocking
} from '@/firebase';
import { collection, doc, query, orderBy, getDocs } from 'firebase/firestore';
import { SlotMachine } from '@/components/display/slot-machine';
import { SidebarWinners } from '@/components/display/sidebar-winners';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';
import { selectWinner } from '@/ai/flows/automated-winner-selection';

export default function DisplayPage() {
  const db = useFirestore();
  const { toast } = useToast();

  // Memoized references for hooks
  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'desc')), [db]);

  const { data: gameState } = useDoc(gameStateRef);
  const { data: employees, isLoading: isLoadingEmployees } = useCollection(employeesRef);
  const { data: winners } = useCollection(winnersQuery);

  // Seed data logic moved to client
  useEffect(() => {
    async function checkAndSeed() {
      if (!employees || employees.length > 0 || isLoadingEmployees) return;
      
      const mockEmployees = [
        { name: "Alice Nguyen", title: "Senior Developer", department: "IT", status: "available", imageUrl: "https://picsum.photos/seed/1/400/500" },
        { name: "Bob Smith", title: "HR Manager", department: "HR", status: "available", imageUrl: "https://picsum.photos/seed/2/400/500" },
        { name: "Charlie Lam", title: "Marketing Lead", department: "Marketing", status: "available", imageUrl: "https://picsum.photos/seed/3/400/500" },
        { name: "Diana Prince", title: "Product Owner", department: "Product", status: "available", imageUrl: "https://picsum.photos/seed/4/400/500" },
        { name: "Evan Wright", title: "Support Specialist", department: "Customer Care", status: "available", imageUrl: "https://picsum.photos/seed/5/400/500" },
        { name: "Fiona Chen", title: "UI/UX Designer", department: "Design", status: "available", imageUrl: "https://picsum.photos/seed/6/400/500" },
        { name: "George Kim", title: "Backend Engineer", department: "IT", status: "available", imageUrl: "https://picsum.photos/seed/7/400/500" },
        { name: "Hannah Abbott", title: "Content Writer", department: "Marketing", status: "available", imageUrl: "https://picsum.photos/seed/8/400/500" },
        { name: "Ivan Rossi", title: "Sales Executive", department: "Sales", status: "available", imageUrl: "https://picsum.photos/seed/9/400/500" },
        { name: "Julia Roberts", title: "Data Analyst", department: "Operations", status: "available", imageUrl: "https://picsum.photos/seed/10/400/500" },
        { name: "Kevin Hart", title: "Comms Director", department: "Communications", status: "available", imageUrl: "https://picsum.photos/seed/11/400/500" },
        { name: "Laura Palmer", title: "Legal Counsel", department: "Legal", status: "available", imageUrl: "https://picsum.photos/seed/12/400/500" },
      ];

      for (const emp of mockEmployees) {
        addDocumentNonBlocking(employeesRef, { ...emp, status: 'available' });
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
  }, [employees, isLoadingEmployees, employeesRef, gameStateRef]);

  // Handle winner processing logic
  const handleProcessWinner = useCallback(async () => {
    if (!employees) return;

    try {
      const result = await selectWinner({ employees });

      if (result.winnerId) {
        const winnerData = employees.find(e => e.id === result.winnerId);
        if (!winnerData) return;

        const winnerRef = doc(db, 'employees', result.winnerId);
        
        // 1. Update employee status
        updateDocumentNonBlocking(winnerRef, { status: 'won' });

        // 2. Record the win
        addDocumentNonBlocking(collection(db, 'winners'), {
          employeeId: result.winnerId,
          name: winnerData.name,
          imageUrl: winnerData.imageUrl,
          title: winnerData.title,
          timestamp: Date.now(),
          prizeRank: 'Employee Award 2025'
        });

        // 3. Update game state to stop spinning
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
      console.error("Failed to process winner:", error);
      updateDocumentNonBlocking(gameStateRef, { isSpinning: false });
    }
  }, [employees, db, gameStateRef, toast]);

  // Monitor spinning state to trigger winner processing
  useEffect(() => {
    if (gameState?.isSpinning) {
      const timer = setTimeout(() => {
        handleProcessWinner();
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [gameState?.isSpinning, handleProcessWinner]);

  // Notify when VIP connects
  useEffect(() => {
    if (gameState?.activeVip && gameState.lastVipConnection > (Date.now() - 5000)) {
      toast({
        title: "VIP Connected!",
        description: `${gameState.activeVip} is ready to spin!`,
      });
    }
  }, [gameState?.activeVip, gameState?.lastVipConnection, toast]);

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
        <div className="text-right">
          <div className="text-sm text-muted-foreground uppercase tracking-widest">VIP Remote Status</div>
          <div className="flex items-center gap-2 justify-end">
             <div className={`w-3 h-3 rounded-full ${gameState.activeVip ? 'bg-green-500 shadow-[0_0_10px_green]' : 'bg-gray-700'}`} />
             <span className="font-bold">{gameState.activeVip || 'Waiting for VIP...'}</span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 relative flex flex-col justify-center items-center">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent pointer-events-none" />
          
          <div className="w-full max-w-6xl">
            <SlotMachine 
              employees={employees?.filter(e => e.status === 'available') || []} 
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
