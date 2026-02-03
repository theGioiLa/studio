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
  const [finishedForId, setFinishedForId] = useState<string | null>(null);
  const [computedTargetX, setComputedTargetX] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const itemWidth = 320; 
  
  // Create a long repeated list for continuous spinning effect
  const repeatedEmployees = employees.length > 0 
    ? [...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees]
    : [];
  
  useEffect(() => {
    if (isSpinning) {
      setRandomOffset((Math.random() - 0.5) * 60);
      setFinishedForId(null);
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
        // High speed continuous spin
        currentX -= 80; 
        if (currentX < -(totalSetWidth * 5)) {
          currentX += totalSetWidth;
        }
        setScrollX(currentX);
        animationFrame = requestAnimationFrame(animate);
      } else if (winnerId) {
        const winnerIndex = employees.findIndex(e => e.id === winnerId);
        if (winnerIndex !== -1) {
          let targetX = computedTargetX;
          if (targetX === null) {
            // Find a target point in the future
            const currentPosIndex = Math.abs(currentX) / itemWidth;
            const targetSet = Math.ceil(currentPosIndex / employees.length) + 1;
            targetX = -( (targetSet * employees.length + winnerIndex) * itemWidth + (itemWidth / 2) + randomOffset );
            setComputedTargetX(targetX);
          }

          // Snappy decelerating stop
          const diff = targetX - currentX;
          if (Math.abs(diff) > 1) {
            currentX += diff * 0.45; 
            setScrollX(currentX);
            animationFrame = requestAnimationFrame(animate);
          } else {
            setScrollX(targetX);
            if (onFinish && finishedForId !== winnerId) {
              setFinishedForId(winnerId);
              // Small delay to ensure display sync
              setTimeout(onFinish, 100);
            }
          }
        } else if (onFinish && finishedForId !== 'no-winner') {
           // Fallback if ID is missing from local list
           setFinishedForId('no-winner');
           onFinish();
        }
      }
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [isSpinning, winnerId, employees, itemWidth, scrollX, randomOffset, onFinish, finishedForId, computedTargetX]);

  return (
    <div className="relative w-full h-[550px] overflow-hidden">
      {/* Selection Center Indicator */}
      <div className="absolute left-1/2 top-0 bottom-0 w-[340px] -translate-x-1/2 z-10 pointer-events-none">
        <div className="absolute inset-0 border-x-4 border-secondary/30 bg-primary/10 shadow-[inset_0_0_150px_rgba(237,0,140,0.2)]" />
      </div>

      {/* Decorative Pointers */}
      <div className="absolute left-1/2 top-0 bottom-0 w-1 z-20 -translate-x-1/2 pointer-events-none">
        <div className="absolute inset-0 w-full bg-gradient-to-b from-transparent via-secondary/60 to-transparent shadow-[0_0_30px_rgba(247,148,29,0.5)] animate-pulse" />
        
        <div className="absolute top-0 left-1/2 -translate-x-1/2 flex flex-col items-center">
          <svg width="48" height="36" viewBox="0 0 40 30" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-[0_0_15px_rgba(247,148,29,0.9)] animate-bounce">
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
          <svg width="48" height="36" viewBox="0 0 40 30" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-[0_0_15px_rgba(247,148,29,0.9)] animate-bounce" style={{ transform: 'rotate(180deg)' }}>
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
              "w-[300px] h-[420px] mx-[10px] bg-card rounded-[2rem] overflow-hidden border-2 border-white/10 relative shrink-0 transition-all duration-500 ease-out",
              emp.id === winnerId && !isSpinning && "border-secondary glow-gold scale-110 z-30 shadow-[0_0_80px_rgba(247,148,29,0.6)]"
            )}
          >
            <div className="relative w-full h-full">
              <Image 
                src={emp.imageUrl} 
                alt={emp.name} 
                fill 
                className="object-cover"
                sizes="300px"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent" />
              
              <div className="absolute bottom-0 left-0 right-0 p-8 text-white">
                <h3 className="text-2xl font-black tracking-tight uppercase italic text-gold">{emp.name}</h3>
                <p className="text-xs text-primary font-bold uppercase tracking-[0.2em] mt-2">{emp.title}</p>
                <div className="h-1.5 w-16 bg-primary mt-4 rounded-full" />
              </div>
              
              {!isSpinning && emp.id === winnerId && (
                <div className="absolute top-8 right-8 bg-secondary text-black font-black px-8 py-3 rounded-full text-sm uppercase italic animate-float glow-gold border-2 border-white/20">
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
