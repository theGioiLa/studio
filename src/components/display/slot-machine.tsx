'use client';

import { useEffect, useState, useRef, useMemo } from 'react';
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
  const [scrollX, setScrollX] = useState(0);
  const [showWinnerUI, setShowWinnerUI] = useState(false);
  const scrollRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const finishedForIdRef = useRef<string | null>(null);
  const targetXRef = useRef<number | null>(null);
  const randomOffsetRef = useRef(0);
  
  const itemWidth = 280; // 260px width + 20px margin
  
  // Create a stable list for the carousel
  const repeatedEmployees = useMemo(() => {
    if (employees.length === 0) return [];
    const repeats = 20; 
    return Array(repeats).fill(employees).flat();
  }, [employees]);
  
  useEffect(() => {
    if (isSpinning) {
      randomOffsetRef.current = (Math.random() - 0.5) * 80;
      finishedForIdRef.current = null;
      targetXRef.current = null;
      setShowWinnerUI(false); 
    }
  }, [isSpinning]);

  useEffect(() => {
    const totalSetWidth = employees.length * itemWidth;
    if (totalSetWidth === 0) return;

    const animate = () => {
      if (isSpinning) {
        // Constant rapid spin
        scrollRef.current -= 80; 
        if (scrollRef.current < -(totalSetWidth * 5)) {
          scrollRef.current += totalSetWidth;
        }
        setScrollX(scrollRef.current);
        animationFrameRef.current = requestAnimationFrame(animate);
      } else if (winnerId) {
        const winnerIndex = employees.findIndex(e => e.id === winnerId);
        if (winnerIndex !== -1) {
          if (targetXRef.current === null) {
            const currentPosIndex = Math.abs(scrollRef.current) / itemWidth;
            const targetSet = Math.ceil(currentPosIndex / employees.length) + 1;
            targetXRef.current = -( (targetSet * employees.length + winnerIndex) * itemWidth + (itemWidth / 2) + randomOffsetRef.current );
          }

          const diff = targetXRef.current! - scrollRef.current;
          // Smooth deceleration
          if (Math.abs(diff) > 0.5) {
            scrollRef.current += diff * 0.08; 
            setScrollX(scrollRef.current);
            animationFrameRef.current = requestAnimationFrame(animate);
          } else {
            // Animation finished
            scrollRef.current = targetXRef.current!;
            setScrollX(scrollRef.current);
            
            if (finishedForIdRef.current !== winnerId) {
              finishedForIdRef.current = winnerId;
              // CRITICAL: Only show the UI labels after the scroll is complete
              setShowWinnerUI(true); 
              if (onFinish) onFinish();
            }
          }
        }
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isSpinning, winnerId, employees, onFinish, itemWidth]);

  return (
    <div className="relative w-full h-[480px] overflow-hidden flex items-center bg-black/20 rounded-[3rem] border border-white/5">
      {/* Selection Center Indicator */}
      <div className="absolute left-1/2 top-0 bottom-0 w-[300px] -translate-x-1/2 z-10 pointer-events-none">
        <div className="absolute inset-0 border-x-4 border-secondary/20 bg-primary/5 shadow-[inset_0_0_150px_rgba(237,0,140,0.1)]" />
      </div>

      {/* Decorative Pointers */}
      <div className="absolute left-1/2 top-0 bottom-0 w-1 z-20 -translate-x-1/2 pointer-events-none">
        <div className="absolute inset-0 w-full bg-gradient-to-b from-transparent via-secondary/40 to-transparent shadow-[0_0_30px_rgba(247,148,29,0.3)]" />
        
        <div className="absolute top-0 left-1/2 -translate-x-1/2 pt-2">
          <svg width="50" height="40" viewBox="0 0 40 30" fill="none" className="drop-shadow-[0_0_15px_rgba(247,148,29,0.8)] animate-bounce">
            <path d="M20 30L0 0H40L20 30Z" fill="url(#paint0_linear_slot)" />
            <defs>
              <linearGradient id="paint0_linear_slot" x1="20" y1="0" x2="20" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FFEAA1" />
                <stop offset="0.5" stopColor="#F7941D" />
                <stop offset="1" stopColor="#B87333" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 pb-2">
          <svg width="50" height="40" viewBox="0 0 40 30" fill="none" className="drop-shadow-[0_0_15px_rgba(247,148,29,0.8)] animate-bounce" style={{ transform: 'rotate(180deg)' }}>
            <path d="M20 30L0 0H40L20 30Z" fill="url(#paint1_linear_slot)" />
            <defs>
              <linearGradient id="paint1_linear_slot" x1="20" y1="0" x2="20" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FFEAA1" />
                <stop offset="0.5" stopColor="#F7941D" />
                <stop offset="1" stopColor="#B87333" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      <div
        className="flex items-center absolute h-full px-[50%] will-change-transform"
        style={{ transform: `translateX(${scrollX}px)` }}
      >
        {repeatedEmployees.map((emp, idx) => {
          const isWinner = emp.id === winnerId;
          const shouldShowHighlight = showWinnerUI && isWinner;
          
          return (
            <div
              key={`${emp.id}-${idx}`}
              className={cn(
                "w-[260px] h-[360px] mx-[10px] bg-card rounded-[2.5rem] overflow-hidden border-2 border-white/5 relative shrink-0 transition-all duration-300",
                shouldShowHighlight && "border-secondary glow-gold scale-110 z-30 shadow-[0_0_80px_rgba(247,148,29,0.4)]"
              )}
            >
              <div className="relative w-full h-full">
                <Image 
                  src={emp.imageUrl} 
                  alt={emp.name} 
                  fill 
                  className="object-cover"
                  sizes="260px"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                
                <div className="absolute bottom-0 left-0 right-0 p-8 text-white">
                  <h3 className="text-2xl font-black tracking-tight uppercase italic text-gold leading-none">{emp.name}</h3>
                  <p className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-3">{emp.title}</p>
                </div>
                
                {shouldShowHighlight && (
                  <div className="absolute top-8 right-8 bg-secondary text-black font-black px-6 py-2 rounded-full text-[10px] uppercase italic animate-pulse glow-gold border border-white/20">
                    WINNER
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Side Fade Gradients */}
      <div className="absolute inset-y-0 left-0 w-64 bg-gradient-to-r from-background via-background/60 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-64 bg-gradient-to-l from-background via-background/60 to-transparent z-10 pointer-events-none" />
    </div>
  );
}