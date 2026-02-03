'use client';

import { useEffect, Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { 
  useFirestore, 
  useDoc, 
  useCollection,
  useMemoFirebase, 
  updateDocumentNonBlocking,
  useAuth,
  useUser,
  initiateAnonymousSignIn
} from '@/firebase';
import { doc, collection } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { Trophy, RefreshCw } from 'lucide-react';

function RemoteContent() {
  const searchParams = useSearchParams();
  const vipName = searchParams.get('vipName') || 'Guest';
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading } = useUser();

  // Đảm bảo user đã sign in để có quyền write
  useEffect(() => {
    if (!isUserLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  
  const { data: gameState } = useDoc(gameStateRef);
  const { data: employees } = useCollection(employeesRef);

  // Tìm thông tin người thắng cuộc từ danh sách employees
  const winnerInfo = useMemo(() => {
    if (!gameState?.currentWinnerId || !employees) return null;
    return employees.find(e => e.id === gameState.currentWinnerId);
  }, [gameState?.currentWinnerId, employees]);

  useEffect(() => {
    if (!user) return;
    // Thông báo cho Main Display biết VIP đã kết nối
    updateDocumentNonBlocking(gameStateRef, {
      activeVip: vipName,
      lastVipConnection: Date.now()
    });
  }, [vipName, gameStateRef, user]);

  const handleSpin = () => {
    if (gameState?.isSpinning || !user) return;
    
    // Phản hồi rung trên mobile
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(200);
    }

    // Kích hoạt trạng thái quay ngay lập tức trên Firestore
    updateDocumentNonBlocking(gameStateRef, {
      isSpinning: true,
      triggerBy: vipName,
      lastUpdate: Date.now(),
      currentWinnerId: '' // Reset winner cho lượt quay mới
    });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-between p-6 galaxy-gradient overflow-hidden">
      <div className="text-center w-full pt-6">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="inline-block px-3 py-1 rounded-full bg-primary/10 border border-primary/20 mb-2">
            <span className="text-primary font-black uppercase tracking-widest text-[10px]">VIP Controller</span>
          </div>
          <h1 className="text-2xl font-bold text-white/90">Chào mừng, {vipName}!</h1>
        </motion.div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm">
        <AnimatePresence mode="wait">
          {gameState?.isSpinning ? (
            // TRẠNG THÁI ĐANG QUAY
            <motion.div
              key="spinning-state"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="text-center"
            >
              <div className="relative">
                <div className="w-48 h-48 rounded-full border-8 border-primary/20 border-t-primary animate-spin mb-8 shadow-[0_0_40px_rgba(237,0,140,0.3)]" />
                <div className="absolute inset-0 flex items-center justify-center">
                   <div className="w-32 h-32 rounded-full bg-primary/5 animate-pulse" />
                </div>
              </div>
              <div className="text-primary text-3xl font-black italic uppercase tracking-tighter animate-bounce">Đang quay...</div>
              <p className="text-muted-foreground mt-4 text-sm font-medium tracking-widest uppercase opacity-60">Hãy cùng chờ đợi kết quả!</p>
            </motion.div>
          ) : winnerInfo ? (
            // TRẠNG THÁI HIỂN THỊ NGƯỜI THẮNG
            <motion.div
              key="winner-revealed"
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full bg-white/5 border border-primary/30 rounded-3xl p-6 backdrop-blur-xl flex flex-col items-center text-center shadow-[0_0_60px_rgba(237,0,140,0.2)]"
            >
              <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center -mt-16 mb-4 shadow-lg border-4 border-background">
                <Trophy className="w-10 h-10 text-background" />
              </div>
              
              <div className="relative w-32 h-32 rounded-2xl overflow-hidden border-2 border-primary/50 mb-4">
                <Image 
                  src={winnerInfo.imageUrl} 
                  alt={winnerInfo.name} 
                  fill 
                  className="object-cover" 
                />
              </div>

              <h2 className="text-primary font-black text-xs uppercase tracking-widest mb-1">Người thắng cuộc</h2>
              <h1 className="text-3xl font-black text-white italic uppercase tracking-tight mb-1">{winnerInfo.name}</h1>
              <p className="text-muted-foreground text-sm font-bold uppercase tracking-wider mb-6">{winnerInfo.title}</p>

              <button
                onClick={handleSpin}
                className="w-full bg-primary hover:bg-primary/90 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-3 transition-transform active:scale-95 shadow-lg"
              >
                <RefreshCw className="w-5 h-5" />
                QUAY TIẾP
              </button>
            </motion.div>
          ) : (
            // TRẠNG THÁI CHỜ QUAY
            <motion.div
              key="spin-button"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 1.2, opacity: 0 }}
            >
              <button
                onClick={handleSpin}
                disabled={!user}
                className="w-64 h-64 rounded-full bg-primary flex flex-col items-center justify-center text-white font-black text-5xl shadow-[0_0_50px_rgba(237,0,140,0.5)] active:scale-95 transition-all relative group disabled:opacity-50"
              >
                <div className="absolute inset-0 rounded-full border-8 border-white/20 animate-[ping_2s_infinite] group-active:animate-none" />
                <span className="tracking-tighter italic">SPIN</span>
                <span className="text-xs uppercase tracking-[0.3em] font-medium opacity-70 mt-2">CHẠM ĐỂ BẮT ĐẦU</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="w-full text-center pb-6">
        <p className="text-[10px] text-muted-foreground uppercase tracking-[0.3em] font-bold opacity-40">
          MytelPay Year End Gala 2025
        </p>
      </div>
    </div>
  );
}

export default function RemotePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex flex-col items-center justify-center">
      <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
      <div className="text-primary font-black tracking-widest text-xs uppercase animate-pulse">ĐANG TẢI...</div>
    </div>}>
      <RemoteContent />
    </Suspense>
  );
}
