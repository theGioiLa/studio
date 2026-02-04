
'use client';

import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';

interface Winner {
  id: string;
  name: string;
  imageUrl: string;
  title: string;
  department: string;
  prizeIcon: string;
  timestamp: number;
  prizeRank?: number;
}

export function SidebarWinners({ winners }: { winners: any[] }) {
  /**
   * Leaderboard Sorting Logic:
   * 1. Priority by Prize Rank (1, 2, 3...)
   * 2. Within same rank, sort by timestamp (earliest first)
   */
  const sortedWinners = [...winners].sort((a, b) => {
    const rankA = a.prizeRank ?? 999;
    const rankB = b.prizeRank ?? 999;
    
    if (rankA !== rankB) {
      return rankA - rankB;
    }
    
    return (a.timestamp || 0) - (b.timestamp || 0);
  });

  return (
    <div className="space-y-4">
      <AnimatePresence mode="popLayout">
        {sortedWinners.map((winner, idx) => (
          <motion.div
            key={winner.id}
            layout
            initial={{ opacity: 0, x: 50, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            className="flex items-center gap-4 p-4 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition-colors group relative overflow-hidden"
          >
            {/* Ảnh đại diện & Icon Giải thưởng */}
            <div className="relative w-16 h-16 rounded-lg overflow-hidden shrink-0 border border-primary/30 group-hover:border-primary transition-colors">
              <Image 
                src={winner.imageUrl || "https://picsum.photos/seed/default/200/200"} 
                alt={winner.name || "Winner"} 
                fill 
                className="object-cover" 
              />
              {/* Prize Icon (Emoji) */}
              <div className="absolute top-0 left-0 bg-secondary text-black w-6 h-6 flex items-center justify-center text-xs rounded-br-lg font-bold shadow-lg z-10">
                {winner.prizeIcon || '🎁'}
              </div>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col justify-center">
              {/* Tên nhân viên */}
              <div className="font-bold text-lg truncate text-white mb-0.5 leading-tight">
                {winner.name || "Award Winner"}
              </div>
              
              {/* Hiển thị Position và Department trên 2 dòng */}
              <div className="flex flex-col gap-0.5">
                {winner.title && (
                  <div className="text-[9px] text-muted-foreground uppercase font-bold tracking-widest truncate">
                    {winner.title}
                  </div>
                )}
                <div className="text-[10px] text-primary font-black uppercase tracking-widest truncate">
                  {winner.department || "MytelPay"}
                </div>
              </div>
            </div>

            {/* Thứ tự vị trí trong leaderboard đã sắp xếp */}
            <div className="text-primary font-black italic text-xl pr-2">
              #{idx + 1}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {sortedWinners.length === 0 && (
        <div className="text-center py-20 text-muted-foreground opacity-50 italic">
          No winners yet...
        </div>
      )}
    </div>
  );
}
