'use client';

import { useEffect, useState, useMemo } from 'react';
import { motion, useAnimation, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface Employee {
  id: string;
  name: string;
  title: string;
  imageUrl: string;
  status: 'available' | 'won';
}

interface SlotMachineProps {
  employees: Employee[];
  isSpinning: boolean;
  onFinish?: () => void;
  winnerId?: string;
}

export function SlotMachine({ employees, isSpinning, onFinish, winnerId }: SlotMachineProps) {
  const controls = useAnimation();
  const [showWinnerUI, setShowWinnerUI] = useState(false);
  const itemWidth = 280; // 260px width + 20px margin
  
  // Create a very long strip for the infinite look
  const setsCount = 50; 
  const repeatedEmployees = useMemo(() => {
    if (employees.length === 0) return [];
    return Array(setsCount).fill(employees).flat();
  }, [employees, setsCount]);

  useEffect(() => {
    if (isSpinning) {
      setShowWinnerUI(false);
      // Start constant rapid linear spin
      controls.start({
        x: [0, -itemWidth * employees.length * 5],
        transition: {
          duration: 10, // Full loop duration
          repeat: Infinity,
          ease: "linear",
        }
      });
    } else if (winnerId) {
      const winnerIndex = employees.findIndex(e => e.id === winnerId);
      if (winnerIndex !== -1) {
        // Calculate stop position: landing on a set near the middle to look natural
        const stopSetIndex = Math.floor(setsCount / 2);
        const targetX = -( (stopSetIndex * employees.length + winnerIndex) * itemWidth );

        controls.start({
          x: targetX,
          transition: {
            duration: 4, // Deceleration duration
            type: "spring",
            damping: 20,
            stiffness: 40,
            restDelta: 0.1
          }
        }).then(() => {
          setShowWinnerUI(true);
          if (onFinish) onFinish();
        });
      }
    } else {
      controls.stop();
    }
  }, [isSpinning, winnerId, employees, controls, onFinish, itemWidth]);

  return (
    <div className="relative w-full h-[480px] overflow-hidden flex items-center bg-black/20 rounded-[3rem] border border-white/5">
      {/* Selection Center Indicator */}
      <div className="absolute left-1/2 top-0 bottom-0 w-[300px] -translate-x-1/2 z-10 pointer-events-none">
        <div className="absolute inset-0 border-x-4 border-secondary/20 bg-primary/5 shadow-[inset_0_0_150px_rgba(237,0,140,0.1)]" />
      </div>

      {/* Decorative Pointers */}
      <div className="absolute left-1/2 top-0 bottom-0 w-1 z-20 -translate-x-1/2 pointer-events-none">
        <div className="absolute inset-0 w-full bg-gradient-to-b from-transparent via-secondary/40 to-transparent shadow-[0_0_30px_rgba(247,148,29,0.3)]" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 pt-2 animate-bounce">
          <svg width="50" height="40" viewBox="0 0 40 30" fill="none" className="drop-shadow-[0_0_15px_rgba(247,148,29,0.8)]">
            <path d="M20 30L0 0H40L20 30Z" fill="url(#paint_gold)" />
            <defs><linearGradient id="paint_gold" x1="20" y1="0" x2="20" y2="30" gradientUnits="userSpaceOnUse"><stop stopColor="#FFEAA1" /><stop offset="0.5" stopColor="#F7941D" /><stop offset="1" stopColor="#B87333" /></linearGradient></defs>
          </svg>
        </div>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 pb-2 animate-bounce rotate-180">
          <svg width="50" height="40" viewBox="0 0 40 30" fill="none" className="drop-shadow-[0_0_15px_rgba(247,148,29,0.8)]">
            <path d="M20 30L0 0H40L20 30Z" fill="url(#paint_gold_rev)" />
            <defs><linearGradient id="paint_gold_rev" x1="20" y1="0" x2="20" y2="30" gradientUnits="userSpaceOnUse"><stop stopColor="#FFEAA1" /><stop offset="0.5" stopColor="#F7941D" /><stop offset="1" stopColor="#B87333" /></linearGradient></defs>
          </svg>
        </div>
      </div>

      <motion.div
        animate={controls}
        initial={{ x: 0 }}
        style={{ willChange: "transform" }}
        className="flex items-center absolute h-full px-[50%]"
      >
        {repeatedEmployees.map((emp, idx) => {
          const isWinner = emp.id === winnerId;
          const shouldHighlight = showWinnerUI && isWinner;
          
          return (
            <div
              key={`${emp.id}-${idx}`}
              className={cn(
                "w-[260px] h-[360px] mx-[10px] bg-card rounded-[2.5rem] overflow-hidden border-2 border-white/5 relative shrink-0 transition-all duration-300",
                shouldHighlight && "border-secondary glow-gold scale-110 z-30 shadow-[0_0_80px_rgba(247,148,29,0.4)]"
              )}
            >
              <div className="relative w-full h-full">
                <Image 
                  src={emp.imageUrl} 
                  alt={emp.name} 
                  fill 
                  className="object-cover"
                  sizes="260px"
                  priority={idx < employees.length * 2}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                
                <div className="absolute bottom-0 left-0 right-0 p-8 text-white">
                  <h3 className="text-2xl font-black tracking-tight uppercase italic text-gold leading-none">{emp.name}</h3>
                  <p className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-3">{emp.title}</p>
                </div>
                
                <AnimatePresence>
                  {shouldHighlight && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="absolute top-8 right-8 bg-secondary text-black font-black px-6 py-2 rounded-full text-[10px] uppercase italic animate-pulse glow-gold border border-white/20"
                    >
                      WINNER
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </motion.div>

      {/* Side Fade Gradients - Optimized: only show when not spinning at high speed */}
      <div className={cn("absolute inset-y-0 left-0 w-64 bg-gradient-to-r from-background via-background/60 to-transparent z-10 pointer-events-none transition-opacity", isSpinning ? "opacity-30" : "opacity-100")} />
      <div className={cn("absolute inset-y-0 right-0 w-64 bg-gradient-to-l from-background via-background/60 to-transparent z-10 pointer-events-none transition-opacity", isSpinning ? "opacity-30" : "opacity-100")} />
    </div>
  );
}
