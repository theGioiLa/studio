
'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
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

// Thẻ nhân viên được tối ưu hóa để tránh re-render thừa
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
        "w-[260px] h-[380px] mx-[10px] bg-card rounded-[2.5rem] overflow-hidden border-2 border-white/5 relative shrink-0 transition-all duration-500 transform-gpu",
        isHighlighted && "border-secondary glow-gold scale-110 z-40 shadow-[0_0_100px_rgba(247,148,29,0.5)]"
      )}
    >
      <div className="relative w-full h-full">
        <Image 
          src={emp.imageUrl || `https://picsum.photos/seed/${emp.id}/400/500`} 
          alt={emp.name} 
          fill 
          className={cn(
            "object-cover transition-all duration-300", 
            isSpinning && !isStopping && "blur-[1px] opacity-80"
          )}
          sizes="260px"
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
});

EmployeeCard.displayName = 'EmployeeCard';

export function SlotMachine({ employees, isSpinning, onFinish, winnerId }: SlotMachineProps) {
  const controls = useAnimation();
  const [showWinnerUI, setShowWinnerUI] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  
  const stopOffsetRef = useRef(140);
  const itemWidth = 280; // 260px width + 20px gap
  
  // Chỉ render 12 bộ để tối ưu hiệu năng DOM
  const repeatedEmployees = useMemo(() => {
    if (employees.length === 0) return [];
    return Array(12).fill(employees).flat();
  }, [employees]);

  const fullLoopWidth = (employees.length || 1) * itemWidth;

  useEffect(() => {
    if (employees.length === 0) return;

    // Giai đoạn 1: Quay nhanh vô hạn - PHẢN HỒI TỨC THÌ
    if (isSpinning && !winnerId && !isStopping) {
      setShowWinnerUI(false);
      controls.start({
        x: [0, -fullLoopWidth],
        transition: {
          x: {
            duration: 0.7, 
            ease: "linear",
            repeat: Infinity,
          }
        }
      });
    } 
    // Giai đoạn 2: Giảm tốc khi có người thắng
    else if (isSpinning && winnerId && !isStopping && !showWinnerUI) {
      setIsStopping(true);
      
      const winnerIndex = employees.findIndex(e => e.id === winnerId);
      if (winnerIndex !== -1) {
        // Vùng dừng ngẫu nhiên ở trung tâm
        stopOffsetRef.current = 140 + (Math.random() - 0.5) * 80;

        // Điểm dừng ở bộ gần cuối (bộ thứ 9)
        const targetSetIndex = 9; 
        const targetX = -( (targetSetIndex * employees.length + winnerIndex) * itemWidth + stopOffsetRef.current );

        controls.start({
          x: targetX,
          transition: {
            duration: 6.0, 
            ease: [0.2, 1, 0.3, 1], 
          }
        }).then(() => {
          setShowWinnerUI(true);
          setIsStopping(false);
          if (onFinish) onFinish();
        });
      }
    } 
    // Reset
    else if (!isSpinning && !winnerId) {
      controls.stop();
      controls.set({ x: 0 });
      setShowWinnerUI(false);
      setIsStopping(false);
    }
  }, [isSpinning, winnerId, employees, controls, fullLoopWidth, isStopping, showWinnerUI, onFinish]);

  return (
    <div 
      className="relative w-full h-[520px] overflow-hidden flex items-center bg-black/40 rounded-[3rem] border border-white/5 backdrop-blur-sm"
      style={{ contain: 'paint layout' }}
    >
      {/* Kim quay Gold */}
      <div className="absolute left-1/2 top-0 bottom-0 w-[300px] -translate-x-1/2 z-20 pointer-events-none">
        <div className="absolute inset-y-0 left-0 w-1 bg-secondary shadow-[0_0_20px_rgba(247,148,29,0.8)]" />
        <div className="absolute inset-y-0 right-0 w-1 bg-secondary shadow-[0_0_20px_rgba(247,148,29,0.8)]" />
        <div className="absolute inset-0 bg-secondary/5" />
      </div>

      {/* Mũi tên định vị */}
      <div className="absolute left-1/2 top-4 z-30 -translate-x-1/2 pointer-events-none animate-bounce">
        <div className="w-8 h-8 bg-secondary shadow-[0_0_20px_rgba(247,148,29,1)]" style={{ clipPath: 'polygon(100% 0, 0 0, 50% 100%)' }} />
      </div>
      <div className="absolute left-1/2 bottom-4 z-30 -translate-x-1/2 pointer-events-none animate-bounce rotate-180">
        <div className="w-8 h-8 bg-secondary shadow-[0_0_20px_rgba(247,148,29,1)]" style={{ clipPath: 'polygon(100% 0, 0 0, 50% 100%)' }} />
      </div>

      <motion.div
        animate={controls}
        initial={{ x: 0 }}
        style={{ willChange: "transform" }}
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

      {/* Fade 2 bên */}
      <div className="absolute inset-y-0 left-0 w-80 bg-gradient-to-r from-background via-background/60 to-transparent z-10 pointer-events-none transform translate-z-0" />
      <div className="absolute inset-y-0 right-0 w-80 bg-gradient-to-l from-background via-background/60 to-transparent z-10 pointer-events-none transform translate-z-0" />
    </div>
  );
}
