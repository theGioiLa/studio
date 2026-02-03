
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
  const containerRef = useRef<HTMLDivElement>(null);
  const itemWidth = 320; // card width (300) + margin (20)
  
  // Create a repeated list for infinite scroll feel
  const repeatedEmployees = [...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees];
  
  // Reset random offset when a new spin starts
  useEffect(() => {
    if (isSpinning) {
      setRandomOffset((Math.random() - 0.5) * 80);
    }
  }, [isSpinning]);

  useEffect(() => {
    let animationFrame: number;
    let currentX = scrollX;

    const animate = () => {
      const totalSetWidth = employees.length * itemWidth;
      
      if (totalSetWidth === 0) return;

      if (isSpinning) {
        // High speed spin
        currentX -= 70; 
        
        // Loop back to start of a middle set to keep it "infinite"
        if (currentX < -(totalSetWidth * 4)) {
          currentX += totalSetWidth;
        }
        setScrollX(currentX);
        animationFrame = requestAnimationFrame(animate);
      } else if (winnerId) {
        // Find winner position in the pool
        const winnerIndex = employees.findIndex(e => e.id === winnerId);
        
        if (winnerIndex !== -1) {
          // targetX calculation: targeting the 4th set to ensure enough distance for slowing down
          const targetX = -( (employees.length * 3 + winnerIndex) * itemWidth + (itemWidth / 2) + randomOffset );
          
          // Easing logic
          const diff = targetX - currentX;
          
          if (diff > 0) {
            currentX -= totalSetWidth;
          }

          if (Math.abs(diff) > 0.5) {
            currentX += (targetX - currentX) * 0.05; 
            setScrollX(currentX);
            animationFrame = requestAnimationFrame(animate);
          } else {
            setScrollX(targetX);
            if (onFinish) onFinish();
          }
        }
      }
    };

    animationFrame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrame);
  }, [isSpinning, winnerId, employees, itemWidth, scrollX, randomOffset, onFinish]);

  return (
    <div className="relative w-full h-[550px] overflow-hidden">
      {/* Selection Area Highlight */}
      <div className="absolute left-1/2 top-0 bottom-0 w-[340px] -translate-x-1/2 z-10 pointer-events-none">
        <div className="absolute inset-0 border-x-2 border-primary/30 bg-primary/5 shadow-[inset_0_0_100px_rgba(237,0,140,0.1)]" />
      </div>

      {/* NEW: Gala Style Pointer Indicators */}
      <div className="absolute left-1/2 top-0 bottom-0 w-1 z-20 -translate-x-1/2 pointer-events-none">
        {/* Central Vertical Beam */}
        <div className="absolute inset-0 w-full bg-gradient-to-b from-transparent via-secondary/40 to-transparent shadow-[0_0_20px_rgba(247,148,29,0.3)] animate-pulse" />
        
        {/* Top Pointer */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 flex flex-col items-center">
          <svg width="40" height="30" viewBox="0 0 40 30" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-[0_0_10px_rgba(247,148,29,0.8)] animate-bounce">
            <path d="M20 30L0 0H40L20 30Z" fill="url(#paint0_linear)" />
            <defs>
              <linearGradient id="paint0_linear" x1="20" y1="0" x2="20" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F7941D" />
                <stop offset="1" stopColor="#E27C00" />
              </linearGradient>
            </defs>
          </svg>
          <div className="w-10 h-1 bg-secondary rounded-full blur-[1px] mt-1 opacity-50" />
        </div>

        {/* Bottom Pointer */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex flex-col-reverse items-center">
          <svg width="40" height="30" viewBox="0 0 40 30" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-[0_0_10px_rgba(247,148,29,0.8)] animate-bounce" style={{ transform: 'rotate(180deg)' }}>
            <path d="M20 30L0 0H40L20 30Z" fill="url(#paint1_linear)" />
            <defs>
              <linearGradient id="paint1_linear" x1="20" y1="0" x2="20" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F7941D" />
                <stop offset="1" stopColor="#E27C00" />
              </linearGradient>
            </defs>
          </svg>
          <div className="w-10 h-1 bg-secondary rounded-full blur-[1px] mb-1 opacity-50" />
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
              "w-[300px] h-[420px] mx-[10px] bg-card rounded-2xl overflow-hidden border border-white/10 relative shrink-0 transition-all duration-700 ease-out",
              emp.id === winnerId && !isSpinning && "ring-4 ring-secondary glow-orange scale-110 z-30 shadow-[0_0_60px_rgba(247,148,29,0.5)]"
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
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
              
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                <h3 className="text-2xl font-black tracking-tight uppercase italic">{emp.name}</h3>
                <p className="text-xs text-primary font-bold uppercase tracking-[0.2em] mt-1">{emp.title}</p>
                <div className="h-1 w-12 bg-primary mt-3" />
              </div>
              
              {!isSpinning && emp.id === winnerId && (
                <div className="absolute top-6 right-6 bg-secondary text-black font-black px-6 py-2 rounded-full text-sm uppercase italic animate-bounce shadow-[0_0_20px_rgba(247,148,29,0.6)]">
                  Winner
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Vignette Overlays */}
      <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />
    </div>
  );
}
