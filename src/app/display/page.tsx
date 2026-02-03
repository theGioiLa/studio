
'use client';

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, orderBy, doc } from 'firebase/firestore';
import { SlotMachine } from '@/components/display/slot-machine';
import { SidebarWinners } from '@/components/display/sidebar-winners';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';
import { seedEmployees, processWinner, toggleSpin } from '@/app/actions';
import Image from 'next/image';

export default function DisplayPage() {
  const [gameState, setGameState] = useState<any>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [winners, setWinners] = useState<any[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    // Initial setup
    seedEmployees();

    // Listen to game state
    const unsubGame = onSnapshot(doc(db, 'gameState', 'current'), (snapshot) => {
      const data = snapshot.data();
      if (data) {
        setGameState(data);
        
        // Handshake Notification
        if (data.activeVip && data.lastVipConnection > (Date.now() - 5000)) {
          toast({
            title: "VIP Connected!",
            description: `${data.activeVip} is ready to spin!`,
          });
        }

        // Logic to trigger process winner after spin duration
        if (data.isSpinning) {
          setTimeout(() => {
            processWinner();
          }, 5000);
        }
      }
    });

    // Listen to employees
    const unsubEmployees = onSnapshot(collection(db, 'employees'), (snapshot) => {
      const emps = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setEmployees(emps);
    });

    // Listen to winners
    const unsubWinners = onSnapshot(query(collection(db, 'winners'), orderBy('timestamp', 'desc')), (snapshot) => {
      const wins = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setWinners(wins);
    });

    return () => {
      unsubGame();
      unsubEmployees();
      unsubWinners();
    };
  }, [toast]);

  if (!gameState) return <div className="min-h-screen bg-background flex items-center justify-center">Loading Gala Experience...</div>;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col overflow-hidden">
      <Toaster />
      
      {/* Header */}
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

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden">
        {/* Slot Section */}
        <section className="flex-1 relative flex flex-col justify-center items-center bg-[url('https://www.transparenttextures.com/patterns/stardust.png')]">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent pointer-events-none" />
          
          <div className="w-full max-w-6xl">
            <SlotMachine 
              employees={employees.filter(e => e.status === 'available')} 
              isSpinning={gameState.isSpinning} 
              winnerId={gameState.currentWinnerId}
            />
          </div>

          <div className="mt-12 text-center z-10">
             {gameState.isSpinning ? (
               <div className="flex flex-col items-center gap-4">
                 <div className="text-4xl font-black italic uppercase tracking-tighter text-secondary animate-bounce">Spinning...</div>
                 <div className="px-6 py-2 bg-secondary/20 border border-secondary text-secondary rounded-full font-bold uppercase text-sm tracking-widest">
                   Triggered by: {gameState.triggerBy}
                 </div>
               </div>
             ) : (
               <div className="text-2xl font-bold text-white/40 uppercase tracking-[0.4em]">Waiting for Spin</div>
             )}
          </div>
        </section>

        {/* Sidebar Winners */}
        <aside className="w-[400px] border-l border-white/5 bg-black/40 backdrop-blur-3xl overflow-y-auto">
          <div className="p-8">
            <h2 className="text-2xl font-bold mb-8 flex items-center gap-3">
              <span className="text-primary text-3xl italic font-black">2025</span> Hall of Fame
            </h2>
            <SidebarWinners winners={winners} />
          </div>
        </aside>
      </main>

      {/* Footer Status */}
      <footer className="h-16 bg-primary border-t border-primary/20 flex items-center px-8 text-white font-bold text-sm tracking-widest uppercase">
        <div className="flex-1 overflow-hidden whitespace-nowrap">
          <div className="inline-block animate-[marquee_20s_linear_infinite]">
            Lucky Draw Live • Happy New Year 2025 • Celebrate Success • MytelPay Community • Winner Announcement Ongoing • 
          </div>
        </div>
      </footer>

      <style jsx global>{`
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
      `}</style>
    </div>
  );
}
