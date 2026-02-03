
'use client';

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  
  // Create a repeated list for infinite scroll feel
  const repeatedEmployees = [...employees, ...employees, ...employees, ...employees, ...employees];
  const itemWidth = 320; // card width + margin
  
  useEffect(() => {
    let animationFrame: number;
    let startTime: number | null = null;
    let currentX = 0;

    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const elapsed = time - startTime;

      if (isSpinning) {
        // High speed spin
        currentX -= 40;
        if (currentX < -(employees.length * itemWidth)) {
          currentX = 0;
        }
        setScrollX(currentX);
        animationFrame = requestAnimationFrame(animate);
      } else if (winnerId) {
        // Find winner position and ease into it
        const winnerIndex = employees.findIndex(e => e.id === winnerId);
        // We add an offset to ensure we land on one of the repeated ones in the middle
        const targetX = -( (employees.length * 2 + winnerIndex) * itemWidth );
        
        // Simple linear interpolation to target for visual demo (real logic would use Framer Motion animate)
        const diff = targetX - currentX;
        if (Math.abs(diff) > 1) {
          currentX += diff * 0.05;
          setScrollX(currentX);
          animationFrame = requestAnimationFrame(animate);
        } else {
          setScrollX(targetX);
        }
      }
    };

    if (isSpinning) {
      animationFrame = requestAnimationFrame(animate);
    }

    return () => cancelAnimationFrame(animationFrame);
  }, [isSpinning, winnerId, employees]);

  return (
    <div className="relative w-full h-[500px] overflow-hidden">
      {/* Selection Line */}
      <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-secondary z-20 -translate-x-1/2 shadow-[0_0_15px_rgba(247,148,29,0.8)]">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-secondary" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-4 h-4 rounded-full bg-secondary" />
      </div>

      <motion.div
        ref={containerRef}
        className="flex items-center absolute h-full px-[50%]"
        animate={{ x: scrollX }}
        transition={isSpinning ? { duration: 0 } : { type: 'spring', damping: 20, stiffness: 50 }}
      >
        {repeatedEmployees.map((emp, idx) => (
          <motion.div
            key={`${emp.id}-${idx}`}
            className={cn(
              "w-[300px] h-[400px] mx-[10px] bg-card rounded-2xl overflow-hidden border border-white/5 relative shrink-0",
              emp.id === winnerId && !isSpinning && "ring-4 ring-secondary glow-orange"
            )}
            initial={{ opacity: 0.8, scale: 0.9 }}
            animate={{ 
              opacity: emp.id === winnerId && !isSpinning ? 1 : 0.8,
              scale: emp.id === winnerId && !isSpinning ? 1.05 : 0.95
            }}
          >
            <div className="relative w-full h-full">
              <Image 
                src={emp.imageUrl} 
                alt={emp.name} 
                fill 
                className="object-cover"
                sizes="300px"
              />
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-6 text-white">
                <h3 className="text-xl font-bold">{emp.name}</h3>
                <p className="text-sm text-white/70">{emp.title}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}
