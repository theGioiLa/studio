
'use server';

import { db } from '@/lib/firebase';
import { 
  doc, 
  updateDoc, 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where,
  setDoc,
  getDoc
} from 'firebase/firestore';
import { selectWinner } from '@/ai/flows/automated-winner-selection';

export async function toggleSpin(isSpinning: boolean, triggerBy: string = 'System') {
  const gameRef = doc(db, 'gameState', 'current');
  await updateDoc(gameRef, {
    isSpinning,
    triggerBy,
    lastUpdate: Date.now()
  });
}

export async function processWinner() {
  // 1. Fetch all employees
  const employeesSnap = await getDocs(collection(db, 'employees'));
  const employees = employeesSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));

  // 2. Run AI selection
  const result = await selectWinner({ employees });

  if (result.winnerId) {
    const winnerRef = doc(db, 'employees', result.winnerId);
    const winnerData = employees.find((e: any) => e.id === result.winnerId);

    // 3. Update employee status
    await updateDoc(winnerRef, { status: 'won' });

    // 4. Record the win
    await addDoc(collection(db, 'winners'), {
      employeeId: result.winnerId,
      name: winnerData.name,
      imageUrl: winnerData.imageUrl,
      title: winnerData.title,
      timestamp: Date.now(),
      prizeRank: 'Employee Award 2025'
    });

    // 5. Update game state
    const gameRef = doc(db, 'gameState', 'current');
    await updateDoc(gameRef, {
      isSpinning: false,
      currentWinnerId: result.winnerId,
      lastUpdate: Date.now()
    });

    return { success: true, winnerId: result.winnerId };
  }

  return { success: false, reason: result.reason };
}

export async function seedEmployees() {
  const snap = await getDocs(collection(db, 'employees'));
  if (snap.empty) {
    const mockEmployees = [
      { name: "Alice Nguyen", title: "Senior Developer", department: "IT", status: "available", imageUrl: "https://picsum.photos/seed/1/400/500" },
      { name: "Bob Smith", title: "HR Manager", department: "HR", status: "available", imageUrl: "https://picsum.photos/seed/2/400/500" },
      { name: "Charlie Lam", title: "Marketing Lead", department: "Marketing", status: "available", imageUrl: "https://picsum.photos/seed/3/400/500" },
      { name: "Diana Prince", title: "Product Owner", department: "Product", status: "available", imageUrl: "https://picsum.photos/seed/4/400/500" },
      { name: "Evan Wright", title: "Support Specialist", department: "Customer Care", status: "available", imageUrl: "https://picsum.photos/seed/5/400/500" },
      { name: "Fiona Chen", title: "UI/UX Designer", department: "Design", status: "available", imageUrl: "https://picsum.photos/seed/6/400/500" },
      { name: "George Kim", title: "Backend Engineer", department: "IT", status: "available", imageUrl: "https://picsum.photos/seed/7/400/500" },
      { name: "Hannah Abbott", title: "Content Writer", department: "Marketing", status: "available", imageUrl: "https://picsum.photos/seed/8/400/500" },
      { name: "Ivan Rossi", title: "Sales Executive", department: "Sales", status: "available", imageUrl: "https://picsum.photos/seed/9/400/500" },
      { name: "Julia Roberts", title: "Data Analyst", department: "Operations", status: "available", imageUrl: "https://picsum.photos/seed/10/400/500" },
      { name: "Kevin Hart", title: "Comms Director", department: "Communications", status: "available", imageUrl: "https://picsum.photos/seed/11/400/500" },
      { name: "Laura Palmer", title: "Legal Counsel", department: "Legal", status: "available", imageUrl: "https://picsum.photos/seed/12/400/500" },
    ];

    for (const emp of mockEmployees) {
      await addDoc(collection(db, 'employees'), emp);
    }
    
    await setDoc(doc(db, 'gameState', 'current'), {
      isSpinning: false,
      triggerBy: '',
      currentWinnerId: '',
      mode: 'live',
      lastUpdate: Date.now()
    });
  }
}

export async function registerVipConnection(vipName: string) {
  const gameRef = doc(db, 'gameState', 'current');
  await updateDoc(gameRef, {
    activeVip: vipName,
    lastVipConnection: Date.now()
  });
}
