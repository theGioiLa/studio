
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
  
  // Create a repeated list for infinite scroll feel - increased repetition for long spins
  const repeatedEmployees = [...employees, ...employees, ...employees, ...employees, ...employees, ...employees, ...employees];
  
  // Reset random offset when a new spin starts
  useEffect(() => {
    if (isSpinning) {
      // Add a random jitter to stop at different positions on the card (center is 0)
      setRandomOffset((Math.random() - 0.5) * 120);
    }
  }, [isSpinning]);

  useEffect(() => {
    let animationFrame: number;
    let currentX = scrollX;

    const animate = () => {
      if (isSpinning) {
        // High speed spin: decrease X for right-to-left movement feel
        currentX -= 70; // Increased speed for more excitement
        
        // Loop back to start of the middle set to keep it "infinite"
        const totalSetWidth = employees.length * itemWidth;
        if (currentX < -(totalSetWidth * 4)) {
          currentX += totalSetWidth;
        }
        setScrollX(currentX);
        animationFrame = requestAnimationFrame(animate);
      } else if (winnerId) {
        // Find winner position in the pool (targeting one of the middle sets for a smooth long stop)
        const winnerIndex = employees.findIndex(e => e.id === winnerId);
        
        if (winnerIndex !== -1) {
          // targetX calculation:
          // 1. (employees.length * 3 + winnerIndex) * itemWidth: gets us to the left edge of the target card in the 4th set
          // 2. + (itemWidth / 2): centers the card on the line
          // 3. + randomOffset: adds the organic jitter
          const targetX = -( (employees.length * 3 + winnerIndex) * itemWidth + (itemWidth / 2) + randomOffset );
          
          // Smooth transition to target with easing
          const diff = targetX - currentX;
          
          // If we are still spinning fast but need to stop, we might be "behind" the target.
          // This logic ensures we always move forward to the target in the next available set.
          if (diff > 0) {
             currentX -= employees.length * itemWidth;
          }

          if (Math.abs(diff) > 0.1) {
            // Smaller easing factor (0.05) makes the stop feel much longer and more "natural" (physical momentum)
            currentX += diff * 0.05; 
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
        <div className="absolute inset-0 border-x-4 border-primary/40 bg-primary/5 shadow-[0_0_50px_rgba(237,0,140,0.15)]" />
      </div>

      {/* Center Line Guides */}
      <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-secondary z-20 -translate-x-1/2 shadow-[0_0_20px_rgba(247,148,29,0.8)] opacity-50">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-6 rotate-45 border-b-2 border-r-2 border-secondary bg-background" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-6 rotate-45 border-t-2 border-l-2 border-secondary bg-background" />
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
              
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white transform transition-transform duration-500">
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
