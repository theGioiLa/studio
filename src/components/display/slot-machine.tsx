
'use client';

import { useEffect, useState, useRef } from 'react';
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
}

export function SlotMachine({ employees, isSpinning, onFinish, winnerId }: SlotMachineProps) {
  const [scrollX, setScrollX] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const itemWidth = 320; // card width + margin
  
  // Create a repeated list for infinite scroll feel
  const repeatedEmployees = [...employees, ...employees, ...employees, ...employees, ...employees];
  
  useEffect(() => {
    let animationFrame: number;
    let currentX = scrollX;

    const animate = () => {
      if (isSpinning) {
        // High speed spin: decrease X
        currentX -= 50;
        // Keep it looping within a reasonable range to prevent massive numbers
        const totalSetWidth = employees.length * itemWidth;
        if (currentX < -(totalSetWidth * 2)) {
          currentX += totalSetWidth;
        }
        setScrollX(currentX);
        animationFrame = requestAnimationFrame(animate);
      } else if (winnerId) {
        // Find winner position in the pool
        const winnerIndex = employees.findIndex(e => e.id === winnerId);
        
        if (winnerIndex !== -1) {
          // We target a specific copy in the repeated list (e.g., the 3rd set)
          const targetX = -( (employees.length * 2 + winnerIndex) * itemWidth );
          
          // Smooth transition to target
          const diff = targetX - currentX;
          if (Math.abs(diff) > 0.5) {
            currentX += diff * 0.1; // Simple easing
            setScrollX(currentX);
            animationFrame = requestAnimationFrame(animate);
          } else {
            setScrollX(targetX);
          }
        }
      }
    };

    animationFrame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrame);
  }, [isSpinning, winnerId, employees, itemWidth, scrollX]);

  return (
    <div className="relative w-full h-[500px] overflow-hidden">
      {/* Selection Area Highlight */}
      <div className="absolute left-1/2 top-0 bottom-0 w-[320px] -translate-x-1/2 z-10 pointer-events-none">
        <div className="absolute inset-0 border-x-2 border-secondary/50 bg-secondary/5 shadow-[0_0_30px_rgba(247,148,29,0.1)]" />
      </div>

      {/* Center Line */}
      <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-secondary z-20 -translate-x-1/2 shadow-[0_0_15px_rgba(247,148,29,0.8)]">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-secondary" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-4 h-4 rounded-full bg-secondary" />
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
              "w-[300px] h-[400px] mx-[10px] bg-card rounded-2xl overflow-hidden border border-white/5 relative shrink-0 transition-all duration-500",
              emp.id === winnerId && !isSpinning && "ring-8 ring-secondary glow-orange scale-105 z-30 shadow-[0_0_50px_rgba(247,148,29,0.4)]"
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
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-6 text-white">
                <h3 className="text-xl font-bold tracking-tight">{emp.name}</h3>
                <p className="text-sm text-white/60 uppercase tracking-widest font-medium mt-1">{emp.title}</p>
              </div>
              
              {!isSpinning && emp.id === winnerId && (
                <div className="absolute top-4 right-4 bg-secondary text-black font-black px-4 py-1 rounded-full text-xs uppercase italic animate-bounce shadow-lg">
                  Winner
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
