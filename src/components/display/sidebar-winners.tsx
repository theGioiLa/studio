
'use client';

import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';

interface Winner {
  id: string;
  name: string;
  imageUrl: string;
  title: string;
  timestamp: number;
}

export function SidebarWinners({ winners }: { winners: Winner[] }) {
  return (
    <div className="space-y-4">
      <AnimatePresence mode="popLayout">
        {winners.map((winner, idx) => (
          <motion.div
            key={winner.id}
            layout
            initial={{ opacity: 0, x: 50, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            className="flex items-center gap-4 p-4 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition-colors group"
          >
            <div className="relative w-16 h-16 rounded-lg overflow-hidden shrink-0 border border-primary/30 group-hover:border-primary transition-colors">
              <Image 
                src={winner.imageUrl} 
                alt={winner.name} 
                fill 
                className="object-cover" 
              />
            </div>
            <div className="flex-1 overflow-hidden">
              <div className="font-bold text-lg truncate">{winner.name}</div>
              <div className="text-xs text-muted-foreground uppercase tracking-widest truncate">{winner.title}</div>
            </div>
            <div className="text-primary font-black italic">#{winners.length - idx}</div>
          </motion.div>
        ))}
      </AnimatePresence>
      {winners.length === 0 && (
        <div className="text-center py-20 text-muted-foreground opacity-50 italic">
          No winners yet...
        </div>
      )}
    </div>
  );
}
