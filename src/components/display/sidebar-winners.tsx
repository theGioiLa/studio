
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
}

export function SidebarWinners({ winners }: { winners: any[] }) {
  // Sắp xếp theo thời gian mới nhất lên đầu
  const sortedWinners = [...winners].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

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
              {/* Prize Icon (Emoji) - Lấy từ dữ liệu Prize */}
              <div className="absolute top-0 left-0 bg-secondary text-black w-6 h-6 flex items-center justify-center text-xs rounded-br-lg font-bold shadow-lg z-10">
                {winner.prizeIcon || '🎁'}
              </div>
            </div>

            <div className="flex-1 overflow-hidden">
              {/* Tên nhân viên */}
              <div className="font-bold text-lg truncate text-white mb-0.5">
                {winner.name || "Award Winner"}
              </div>
              
              {/* Chức vụ & Phòng ban: Chỉ hiện phòng ban nếu chức vụ trống */}
              <div className="text-[10px] text-muted-foreground uppercase font-black tracking-widest truncate">
                {winner.title 
                  ? `${winner.title} • ${winner.department}` 
                  : (winner.department || "MytelPay")
                }
              </div>
            </div>

            {/* Thứ tự thắng (Số thứ tự ngược) */}
            <div className="text-primary font-black italic text-xl pr-2">
              #{sortedWinners.length - idx}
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
