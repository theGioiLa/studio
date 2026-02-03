
'use client';

import { useEffect, useState, useRef } from 'react';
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
  const [randomOffset, setRandomOffset] = useState(0);
  const finishedForIdRef = useRef<string | null>(null);
  const [computedTargetX, setComputedTargetX] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const itemWidth = 280; 
  
  const repeatedEmployees = employees.length > 0 
    ? [...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees]
    : [];
  
  useEffect(() => {
    if (isSpinning) {
      setRandomOffset((Math.random() - 0.5) * 60);
      finishedForIdRef.current = null;
      setComputedTargetX(null);
    }
  }, [isSpinning]);

  useEffect(() => {
    let animationFrame: number;
    let currentX = scrollX;

    const animate = () => {
      const totalSetWidth = employees.length * itemWidth;
      if (totalSetWidth === 0) return;

      if (isSpinning) {
        // Constant high-speed spin
        currentX -= 95; 
        if (currentX < -(totalSetWidth * 5)) {
          currentX += totalSetWidth;
        }
        setScrollX(currentX);
        animationFrame = requestAnimationFrame(animate);
      } else if (winnerId) {
        // Stopping logic with easing
        const winnerIndex = employees.findIndex(e => e.id === winnerId);
        if (winnerIndex !== -1) {
          let targetX = computedTargetX;
          if (targetX === null) {
            const currentPosIndex = Math.abs(currentX) / itemWidth;
            const targetSet = Math.ceil(currentPosIndex / employees.length) + 1;
            targetX = -( (targetSet * employees.length + winnerIndex) * itemWidth + (itemWidth / 2) + randomOffset );
            setComputedTargetX(targetX);
          }

          const diff = targetX! - currentX;
          if (Math.abs(diff) > 1) {
            // Smooth easing into the target
            currentX += diff * 0.15; 
            setScrollX(currentX);
            animationFrame = requestAnimationFrame(animate);
          } else {
            setScrollX(targetX!);
            // CRITICAL: Use ref to ensure onFinish is only called once per winner
            if (onFinish && finishedForIdRef.current !== winnerId) {
              finishedForIdRef.current = winnerId;
              onFinish();
            }
          }
        } else if (onFinish && finishedForIdRef.current !== 'no-winner') {
           finishedForIdRef.current = 'no-winner';
           onFinish();
        }
      }
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [isSpinning, winnerId, employees, itemWidth, scrollX, randomOffset, onFinish, computedTargetX]);

  return (
    <div className="relative w-full h-[480px] overflow-hidden flex items-center">
      {/* Selection Center Indicator */}
      <div className="absolute left-1/2 top-0 bottom-0 w-[300px] -translate-x-1/2 z-10 pointer-events-none">
        <div className="absolute inset-0 border-x-4 border-secondary/30 bg-primary/10 shadow-[inset_0_0_100px_rgba(237,0,140,0.15)]" />
      </div>

      {/* Decorative Pointers */}
      <div className="absolute left-1/2 top-0 bottom-0 w-1 z-20 -translate-x-1/2 pointer-events-none">
        <div className="absolute inset-0 w-full bg-gradient-to-b from-transparent via-secondary/60 to-transparent shadow-[0_0_20px_rgba(247,148,29,0.5)] animate-pulse" />
        
        <div className="absolute top-0 left-1/2 -translate-x-1/2 flex flex-col items-center">
          <svg width="40" height="30" viewBox="0 0 40 30" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-[0_0_15px_rgba(247,148,29,0.9)] animate-bounce">
            <path d="M20 30L0 0H40L20 30Z" fill="url(#paint0_linear)" />
            <defs>
              <linearGradient id="paint0_linear" x1="20" y1="0" x2="20" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FFEAA1" />
                <stop offset="0.5" stopColor="#F7941D" />
                <stop offset="1" stopColor="#B87333" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex flex-col-reverse items-center">
          <svg width="40" height="30" viewBox="0 0 40 30" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-[0_0_15px_rgba(247,148,29,0.9)] animate-bounce" style={{ transform: 'rotate(180deg)' }}>
            <path d="M20 30L0 0H40L20 30Z" fill="url(#paint1_linear)" />
            <defs>
              <linearGradient id="paint1_linear" x1="20" y1="0" x2="20" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FFEAA1" />
                <stop offset="0.5" stopColor="#F7941D" />
                <stop offset="1" stopColor="#B87333" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      <div
        ref={containerRef}
        className="flex items-center absolute h-full px-[50%]"
        style={{ transform: `translateX(${scrollX}px)` }}
      >
        {repeatedEmployees.map((emp, idx) => (
          <div
            key={`${emp.id}-${idx}`}
            className={cn(
              "w-[260px] h-[360px] mx-[10px] bg-card rounded-[2rem] overflow-hidden border-2 border-white/10 relative shrink-0 transition-all duration-500 ease-out",
              emp.id === winnerId && !isSpinning && "border-secondary glow-gold scale-110 z-30 shadow-[0_0_60px_rgba(247,148,29,0.5)]"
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
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent" />
              
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                <h3 className="text-xl font-black tracking-tight uppercase italic text-gold leading-none">{emp.name}</h3>
                <p className="text-[9px] text-primary font-bold uppercase tracking-[0.2em] mt-2">{emp.title}</p>
                <div className="h-1 w-12 bg-primary mt-3 rounded-full" />
              </div>
              
              {!isSpinning && emp.id === winnerId && (
                <div className="absolute top-6 right-6 bg-secondary text-black font-black px-6 py-2 rounded-full text-[10px] uppercase italic animate-float glow-gold border border-white/20">
                  WINNER
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Side Fade Gradients */}
      <div className="absolute inset-y-0 left-0 w-48 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-48 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />
    </div>
  );
}
