
'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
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
  const [isStopping, setIsStopping] = useState(false);
  const itemWidth = 280; // 260px width + 20px gap
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Create a stable long strip for the infinite look
  const setsCount = 40; 
  const repeatedEmployees = useMemo(() => {
    if (employees.length === 0) return [];
    return Array(setsCount).fill(employees).flat();
  }, [employees, setsCount]);

  const fullLoopWidth = employees.length * itemWidth;

  useEffect(() => {
    if (employees.length === 0) return;

    if (isSpinning && !isStopping) {
      setShowWinnerUI(false);
      setIsStopping(false);
      
      // Phase 1: Acceleration to constant fast loop
      controls.start({
        x: [0, -fullLoopWidth * 2],
        transition: {
          x: {
            duration: 3,
            ease: "easeIn",
            repeat: Infinity,
          }
        }
      });
    } else if (winnerId && !showWinnerUI) {
      setIsStopping(true);
      
      const winnerIndex = employees.findIndex(e => e.id === winnerId);
      if (winnerIndex !== -1) {
        // Calculate the target position: 
        // We want to land on a set that is far enough to allow smooth deceleration
        // targetX = -(index * width) but we add several full loops for a long slow down
        const currentX = (controls as any).get()?.x || 0;
        const currentPosInLoop = Math.abs(currentX % fullLoopWidth);
        
        // Find a landing point roughly 3-4 loops away for dramatic effect
        const targetSetIndex = 15; 
        const targetX = -( (targetSetIndex * employees.length + winnerIndex) * itemWidth );

        controls.start({
          x: targetX,
          transition: {
            duration: 6,
            ease: [0.23, 1, 0.32, 1], // Power4.easeOut / Casino-style deceleration
          }
        }).then(() => {
          setShowWinnerUI(true);
          setIsStopping(false);
          if (onFinish) onFinish();
        });
      }
    }
  }, [isSpinning, winnerId, employees, controls, fullLoopWidth, isStopping, showWinnerUI, onFinish]);

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-[520px] overflow-hidden flex items-center bg-black/40 rounded-[3rem] border border-white/5 backdrop-blur-sm"
    >
      {/* Selection Center Indicator (The Orange Line/Zone) */}
      <div className="absolute left-1/2 top-0 bottom-0 w-[300px] -translate-x-1/2 z-20 pointer-events-none">
        <div className="absolute inset-y-0 left-0 w-1 bg-secondary shadow-[0_0_20px_rgba(247,148,29,0.8)]" />
        <div className="absolute inset-y-0 right-0 w-1 bg-secondary shadow-[0_0_20px_rgba(247,148,29,0.8)]" />
        <div className="absolute inset-0 bg-secondary/5" />
      </div>

      {/* Center Pointers */}
      <div className="absolute left-1/2 top-4 z-30 -translate-x-1/2 pointer-events-none animate-bounce">
        <div className="w-8 h-8 bg-secondary rotate-45 shadow-[0_0_20px_rgba(247,148,29,1)]" style={{ clipPath: 'polygon(100% 0, 0 0, 50% 100%)' }} />
      </div>
      <div className="absolute left-1/2 bottom-4 z-30 -translate-x-1/2 pointer-events-none animate-bounce rotate-180">
        <div className="w-8 h-8 bg-secondary rotate-45 shadow-[0_0_20px_rgba(247,148,29,1)]" style={{ clipPath: 'polygon(100% 0, 0 0, 50% 100%)' }} />
      </div>

      <motion.div
        animate={controls}
        initial={{ x: 0 }}
        style={{ willChange: "transform" }}
        className="flex items-center absolute h-full px-[50%]"
      >
        {repeatedEmployees.map((emp, idx) => {
          const isWinner = emp.id === winnerId;
          const isHighlighted = showWinnerUI && isWinner;
          
          return (
            <div
              key={`${emp.id}-${idx}`}
              className={cn(
                "w-[260px] h-[380px] mx-[10px] bg-card rounded-[2.5rem] overflow-hidden border-2 border-white/5 relative shrink-0 transition-transform duration-500",
                isHighlighted && "border-secondary glow-gold scale-110 z-40 shadow-[0_0_100px_rgba(247,148,29,0.5)]"
              )}
            >
              <div className="relative w-full h-full">
                <Image 
                  src={emp.imageUrl || "https://picsum.photos/seed/default/400/500"} 
                  alt={emp.name} 
                  fill 
                  className={cn("object-cover", isSpinning && !isStopping && "blur-[1px]")}
                  sizes="260px"
                  priority={idx < employees.length * 2}
                  data-ai-hint="employee photo"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent" />
                
                <div className="absolute bottom-0 left-0 right-0 p-8 text-white">
                  <h3 className="text-2xl font-black tracking-tight uppercase italic text-gold leading-tight truncate">{emp.name}</h3>
                  <p className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-2 truncate">{emp.title}</p>
                </div>
                
                <AnimatePresence>
                  {isHighlighted && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.5, y: 20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      className="absolute top-6 right-6 bg-secondary text-black font-black px-4 py-1.5 rounded-full text-[10px] uppercase italic animate-pulse glow-gold z-50"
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

      {/* Side Fade Gradients */}
      <div className="absolute inset-y-0 left-0 w-80 bg-gradient-to-r from-background via-background/60 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-80 bg-gradient-to-l from-background via-background/60 to-transparent z-10 pointer-events-none" />
    </div>
  );
}
