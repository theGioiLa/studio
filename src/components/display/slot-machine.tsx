
'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import { motion, useAnimation } from 'framer-motion';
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
  lastUpdate?: number;
}

const EmployeeCard = React.memo(({ emp, isWinner, showWinnerUI, isSpinning, isStopping }: { 
  emp: Employee, 
  isWinner: boolean, 
  showWinnerUI: boolean, 
  isSpinning: boolean,
  isStopping: boolean
}) => {
  const isHighlighted = showWinnerUI && isWinner;
  
  return (
    <div
      className={cn(
        "w-[260px] h-[380px] mx-[10px] bg-card rounded-[2.5rem] overflow-hidden border-2 border-white/5 relative shrink-0 transition-all duration-700 transform-gpu",
        isHighlighted && "border-secondary glow-gold scale-110 z-40 shadow-[0_0_100px_rgba(247,148,29,0.5)]"
      )}
    >
      <div className="relative w-full h-full">
        <Image 
          src={emp.imageUrl || `https://picsum.photos/seed/${emp.id}/400/500`} 
          alt={emp.name} 
          fill 
          className={cn(
            "transition-opacity duration-500", 
            (isSpinning || isStopping) && !isWinner && "opacity-60 blur-[1px]",
            isWinner && showWinnerUI && "opacity-100 blur-0"
          )}
          sizes="260px"
          data-ai-hint="employee headshot"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent" />
        
        <div className="absolute bottom-0 left-0 right-0 p-8 text-white">
          <h3 className="text-2xl font-black tracking-tight uppercase italic text-gold leading-tight truncate">{emp.name}</h3>
          <p className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-2 truncate">{emp.title}</p>
        </div>
      </div>
    </div>
  );
});

EmployeeCard.displayName = 'EmployeeCard';

export function SlotMachine({ employees, isSpinning, onFinish, winnerId, lastUpdate }: SlotMachineProps) {
  const controls = useAnimation();
  const [showWinnerUI, setShowWinnerUI] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const animationActiveRef = useRef<string | null>(null);
  const currentXRef = useRef(0);
  
  const itemWidth = 280; // 260px + 20px margin
  const centerOffset = itemWidth / 2;
  const [randomJitter] = useState(() => (Math.random() - 0.5) * 40);

  const repeatedEmployees = useMemo(() => {
    if (employees.length === 0) return [];
    // Ensure enough cards for a long, smooth spin
    const multiplier = Math.max(50, Math.ceil(25000 / (employees.length * itemWidth)));
    return Array(multiplier).fill(employees).flat();
  }, [employees, itemWidth]);

  const fullLoopWidth = (employees.length || 1) * itemWidth;

  useEffect(() => {
    if (employees.length === 0) return;

    const spinKey = `${winnerId}-${lastUpdate}`;

    if (isSpinning && winnerId) {
      if (animationActiveRef.current !== spinKey) {
        animationActiveRef.current = spinKey;
        setShowWinnerUI(false);
        setIsStopping(false);
        
        /** 
         * PHASE 1: CONSTANT SPEED
         * We use a very long duration linear animation instead of Infinity repeat
         * to prevent "snapping" when taking over the animation.
         */
        controls.start({
          x: -100000, 
          transition: {
            duration: 120, // 2 minutes of constant spin
            ease: "linear",
          }
        });

        const stopTimer = setTimeout(() => {
          setIsStopping(true);
          
          const winnerIndex = employees.findIndex(e => e.id === winnerId);
          if (winnerIndex !== -1) {
            // Get current exact position to ensure seamless transition
            const currentX = currentXRef.current;
            const absX = Math.abs(currentX);
            
            // We want to stop after a few more full loops to build tension
            const stopInLoops = 6;
            const targetPosInLoop = (winnerIndex * itemWidth) + centerOffset + randomJitter;
            
            // Calculate absolute target position
            const currentLoopCount = Math.floor(absX / fullLoopWidth);
            const targetAbsX = (currentLoopCount + stopInLoops) * fullLoopWidth + targetPosInLoop;
            const finalX = -targetAbsX;

            // Stop current linear animation and immediately start deceleration
            controls.stop();
            controls.set({ x: currentX });
            
            controls.start({
              x: finalX,
              transition: {
                duration: 7.5,
                // Custom cubic-bezier for a natural, mechanical heavy-wheel feel
                ease: [0.12, 1, 0.28, 1], 
              }
            }).then(() => {
              setShowWinnerUI(true);
              setIsStopping(false);
              if (onFinish) onFinish();
            });
          }
        }, 3000); // 3 seconds of high-speed spin before starting the stop sequence

        return () => clearTimeout(stopTimer);
      }
    } else if (!isSpinning && !winnerId) {
      controls.stop();
      controls.set({ x: 0 });
      currentXRef.current = 0;
      setShowWinnerUI(false);
      setIsStopping(false);
      animationActiveRef.current = null;
    }
  }, [isSpinning, winnerId, lastUpdate, employees, controls, fullLoopWidth, onFinish, itemWidth, centerOffset, randomJitter]);

  return (
    <div 
      className="relative w-full h-[520px] overflow-hidden flex items-center bg-black/40 rounded-[3rem] border border-white/5 backdrop-blur-sm"
      style={{ contain: 'paint layout' }}
    >
      {/* Target Zone Indicators */}
      <div className="absolute left-1/2 top-0 bottom-0 w-[300px] -translate-x-1/2 z-20 pointer-events-none">
        <div className="absolute inset-y-0 left-0 w-1 bg-secondary shadow-[0_0_20px_rgba(247,148,29,0.8)]" />
        <div className="absolute inset-y-0 right-0 w-1 bg-secondary shadow-[0_0_20px_rgba(247,148,29,0.8)]" />
      </div>

      <div className="absolute left-1/2 top-4 -translate-x-1/2 z-30 pointer-events-none">
        <svg width="40" height="20" viewBox="0 0 40 20" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 20L0 0H40L20 20Z" fill="#FBAE17" className="drop-shadow-[0_0_15px_rgba(251,174,23,0.9)]" />
        </svg>
      </div>
      <div className="absolute left-1/2 bottom-4 -translate-x-1/2 z-30 pointer-events-none rotate-180">
        <svg width="40" height="20" viewBox="0 0 40 20" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 20L0 0H40L20 20Z" fill="#FBAE17" className="drop-shadow-[0_0_15px_rgba(251,174,23,0.9)]" />
        </svg>
      </div>

      {/* Spinning Rail */}
      <motion.div
        animate={controls}
        initial={{ x: 0 }}
        style={{ willChange: "transform" }}
        onUpdate={(latest: any) => {
          if (latest.x !== undefined) currentXRef.current = latest.x;
        }}
        className="flex items-center absolute h-full px-[50%] transform-gpu"
      >
        {repeatedEmployees.map((emp, idx) => (
          <EmployeeCard 
            key={`${emp.id}-${idx}`}
            emp={emp}
            isWinner={emp.id === winnerId}
            showWinnerUI={showWinnerUI}
            isSpinning={isSpinning}
            isStopping={isStopping}
          />
        ))}
      </motion.div>

      {/* Decorative Gradients */}
      <div className="absolute inset-y-0 left-0 w-80 bg-gradient-to-r from-background via-background/60 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-80 bg-gradient-to-l from-background via-background/60 to-transparent z-10 pointer-events-none" />
    </div>
  );
}
