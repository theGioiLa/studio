
'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
  useFirestore, 
  useCollection, 
  useDoc,
  useMemoFirebase,
  setDocumentNonBlocking,
  updateDocumentNonBlocking,
  deleteDocumentNonBlocking,
  useAuth,
  useUser,
  initiateAnonymousSignIn
} from '@/firebase';
import { collection, doc, query, orderBy } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  ArrowLeft, 
  UserPlus, 
  Trash2, 
  Edit2, 
  Users, 
  Search, 
  Lock, 
  Key, 
  Image as ImageIcon, 
  Trophy,
  Plus,
  Coins,
  CheckSquare,
  Square,
  AlertTriangle,
  History,
  Activity,
  Database,
  Crown,
  HandMetal,
  UserCheck
} from 'lucide-react';
import { Toaster } from '@/components/ui/toaster';
import { useToast } from '@/hooks/use-toast';
import { motion } from 'framer-motion';

interface Employee {
  id: string;
  name: string;
  title: string;
  department: string;
  imageUrl: string;
  status: 'available' | 'won';
  role: 'Super Admin' | 'VVIP' | 'VIP' | 'VIP1';
}

interface Prize {
  id: string;
  name: string;
  icon: string;
  valueMMK: number;
  quantity: number;
  rank: number;
  eligibleEmployeeIds?: string[];
}

interface GameState {
  isSpinning: boolean;
  showResult: boolean;
  triggerBy: string;
  currentWinnerId: string;
  mode: string;
  activeVip: string | null;
  lastUpdate: number;
}

interface VipUsage {
  id: string;
  spinCount: number;
  maxSpins: number;
}

const ROLE_PRIORITY: Record<string, number> = {
  'Super Admin': 1,
  'VVIP': 2,
  'VIP': 3,
  'VIP1': 4
};

const DEPARTMENTS = [
  'MytelPay', 'Board of Directors', 'MytelPay Executive', 'IT Center', 'Business Center', 'Technical Center', 'Customer Care', 'Finance Department', 'Product Department', 'Admin Department', 'B2B', 'FBB', 'Public Affairs Department', 'Business Analysis', 'Risk Division', 'Business & Partnership Department'
];

export default function AdminPage() {
  const db = useFirestore();
  const auth = useAuth();
  const { user, isUserLoading: isAuthLoading } = useUser();
  const { toast } = useToast();

  const [adminIdInput, setAdminIdInput] = useState('');
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [loginError, setLoginError] = useState('');

  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const prizesRef = useMemoFirebase(() => collection(db, 'prizes'), [db]);
  const winnersQuery = useMemoFirebase(() => query(collection(db, 'winners'), orderBy('timestamp', 'desc')), [db]);
  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const vipUsageRef = useMemoFirebase(() => collection(db, 'vipUsage'), [db]);
  
  const { data: employees } = useCollection<Employee>(employeesRef);
  const { data: prizes } = useCollection<Prize>(prizesRef);
  const { data: winners } = useCollection<any>(winnersQuery);
  const { data: gameState } = useDoc<GameState>(gameStateRef);
  const { data: vipUsages } = useCollection<VipUsage>(vipUsageRef);
  
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [editingPrize, setEditingPrize] = useState<Prize | null>(null);
  
  const [isEmpDialogOpen, setIsEmpDialogOpen] = useState(false);
  const [isPrizeDialogOpen, setIsPrizeDialogOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const [newEmp, setNewEmp] = useState<Partial<Employee>>({
    id: '', name: '', title: '', department: 'MytelPay', role: 'VIP', status: 'available', imageUrl: ''
  });

  const [newPrize, setNewPrize] = useState<Partial<Prize>>({
    id: '', name: '', icon: '🎁', valueMMK: 0, quantity: 1, rank: 3, eligibleEmployeeIds: []
  });

  useEffect(() => {
    if (!isAuthLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isAuthLoading, auth]);

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!employees) return;
    const found = employees.find(e => e.id.toLowerCase() === adminIdInput.toLowerCase() && (e.role === 'Super Admin' || e.role === 'VVIP'));
    if (found) {
      setIsAuthorized(true);
      setLoginError('');
      toast({ title: "Authorized", description: `Welcome back, ${found.name}` });
    } else {
      setLoginError('Access Denied. Only Super Admins or VVIPs can access this panel.');
    }
  };

  const vvipEmployees = useMemo(() => employees?.filter(e => e.role === 'VVIP') || [], [employees]);

  const handleSetActiveVip = (vipId: string | null) => {
    updateDocumentNonBlocking(gameStateRef, { activeVip: vipId });
    toast({ title: "Turn Updated", description: vipId ? "Assigned active turn." : "Released control." });
  };

  const handleSetMaxSpins = (vipId: string, maxSpins: number) => {
    const currentUsage = vipUsages?.find(u => u.id === vipId);
    setDocumentNonBlocking(doc(db, 'vipUsage', vipId), {
      id: vipId,
      spinCount: currentUsage?.spinCount || 0,
      maxSpins: maxSpins
    }, { merge: true });
    toast({ title: "Quota Updated", description: `Max spins set to ${maxSpins}` });
  };

  const handleSaveEmployee = () => {
    if (!newEmp.name || !newEmp.id) return;
    const docId = newEmp.id.toString();
    setDocumentNonBlocking(doc(db, 'employees', docId), {
      ...newEmp,
      imageUrl: newEmp.imageUrl || `https://picsum.photos/seed/${docId}/400/500`,
      status: newEmp.status || 'available',
      role: newEmp.role || 'VIP'
    }, { merge: true });
    setIsEmpDialogOpen(false);
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <Toaster />
        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-8 border border-primary/20">
          <Lock className="w-10 h-10 text-primary" />
        </div>
        <h1 className="text-3xl font-black text-white italic uppercase mb-8">Gala Control</h1>
        <form onSubmit={handleAdminLogin} className="space-y-4 max-w-sm mx-auto">
          <Input placeholder="Enter Official ID" value={adminIdInput} onChange={(e) => setAdminIdInput(e.target.value)} className="bg-white/5 h-14 text-lg font-bold" />
          {loginError && <div className="text-destructive text-xs font-bold uppercase">{loginError}</div>}
          <Button type="submit" className="w-full h-14 text-lg font-black bg-primary">Unlock System</Button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground p-8 max-sm:p-4">
      <Toaster />
      <header className="max-w-7xl mx-auto flex justify-between items-center mb-12">
        <div className="flex items-center gap-6">
          <Link href="/"><Button variant="ghost" size="icon" className="rounded-full bg-white/5"><ArrowLeft className="w-5 h-5" /></Button></Link>
          <h1 className="text-4xl font-black italic uppercase text-white">Gala <span className="text-secondary">Control</span></h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto">
        <Tabs defaultValue="turns" className="space-y-8">
          <TabsList className="bg-white/5 border border-white/10 p-1 rounded-2xl h-14">
            <TabsTrigger value="turns" className="rounded-xl px-6 font-black uppercase text-[10px]">
              <Crown className="w-4 h-4 mr-2" /> VVIP Turns
            </TabsTrigger>
            <TabsTrigger value="participants" className="rounded-xl px-6 font-black uppercase text-[10px]">
              <Users className="w-4 h-4 mr-2" /> Members
            </TabsTrigger>
            <TabsTrigger value="prizes" className="rounded-xl px-6 font-black uppercase text-[10px]">
              <Trophy className="w-4 h-4 mr-2" /> Prizes
            </TabsTrigger>
          </TabsList>

          <TabsContent value="turns" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-card/40 border border-white/5 rounded-3xl p-8">
                <h2 className="text-xl font-black italic uppercase text-secondary mb-6 flex items-center gap-2">
                  <UserCheck className="w-5 h-5" /> Active Controller
                </h2>
                <div className="space-y-4">
                  <div className={`p-6 rounded-2xl border-2 transition-all ${!gameState?.activeVip ? 'border-primary/40 bg-primary/5' : 'border-white/5 bg-white/5'}`}>
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-white uppercase italic">Nobody Assigned</span>
                      <Button variant={!gameState?.activeVip ? 'default' : 'ghost'} onClick={() => handleSetActiveVip(null)} className="h-8 text-[10px] font-black uppercase">Release</Button>
                    </div>
                  </div>
                  {vvipEmployees.map(vvip => {
                    const isActive = gameState?.activeVip === vvip.id;
                    const usage = vipUsages?.find(u => u.id === vvip.id);
                    return (
                      <div key={vvip.id} className={`p-6 rounded-2xl border-2 transition-all ${isActive ? 'border-secondary bg-secondary/10' : 'border-white/5 bg-white/5'}`}>
                        <div className="flex justify-between items-center mb-4">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full overflow-hidden border border-white/10">
                              <Image src={vvip.imageUrl} alt={vvip.name} width={40} height={40} className="object-cover" />
                            </div>
                            <div>
                              <div className="font-black text-white">{vvip.name}</div>
                              <div className="text-[10px] text-white/40 font-mono">#{vvip.id}</div>
                            </div>
                          </div>
                          <Button 
                            variant={isActive ? 'secondary' : 'outline'} 
                            onClick={() => handleSetActiveVip(vvip.id)}
                            className="h-8 text-[10px] font-black uppercase"
                          >
                            {isActive ? 'Current' : 'Assign Turn'}
                          </Button>
                        </div>
                        <div className="flex items-center gap-4 pt-4 border-t border-white/5">
                           <div className="text-[10px] font-black text-white/40 uppercase">Quota: {usage?.spinCount || 0} / {usage?.maxSpins || 0}</div>
                           <Input 
                            type="number" 
                            className="w-20 h-8 bg-black/20 text-xs" 
                            placeholder="Max" 
                            defaultValue={usage?.maxSpins || 0}
                            onBlur={(e) => handleSetMaxSpins(vvip.id, parseInt(e.target.value) || 0)}
                           />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-card/40 border border-white/5 rounded-3xl p-8">
                <h2 className="text-xl font-black italic uppercase text-primary mb-6 flex items-center gap-2">
                  <Activity className="w-5 h-5" /> Gala Operations
                </h2>
                <div className="p-6 bg-white/5 rounded-2xl space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase text-white/40">Status</span>
                    <span className={`text-xs font-black uppercase ${gameState?.isSpinning ? 'text-primary' : 'text-green-500'}`}>{gameState?.isSpinning ? 'Spinning' : 'Idle'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase text-white/40">Authorized VVIP</span>
                    <span className="text-xs font-black text-secondary">{employees?.find(e => e.id === gameState?.activeVip)?.name || 'NONE'}</span>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="participants">
            <div className="bg-card/40 border border-white/5 rounded-3xl p-6">
               <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[10px] uppercase font-black">Member</TableHead>
                    <TableHead className="text-[10px] uppercase font-black">Role</TableHead>
                    <TableHead className="text-[10px] uppercase font-black">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees?.map(emp => (
                    <TableRow key={emp.id} className="border-white/5">
                      <TableCell className="font-bold text-white">{emp.name} <span className="text-white/20 ml-2">#{emp.id}</span></TableCell>
                      <TableCell>
                        <span className={`text-[10px] font-black uppercase px-3 py-1 rounded-full ${emp.role === 'VVIP' ? 'bg-secondary/20 text-secondary' : 'bg-white/5'}`}>{emp.role}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => { setEditingEmployee(emp); setNewEmp(emp); setIsEmpDialogOpen(true); }}><Edit2 className="w-4 h-4" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
               </Table>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={isEmpDialogOpen} onOpenChange={setIsEmpDialogOpen}>
        <DialogContent className="bg-card border-white/10 text-white">
          <DialogHeader><DialogTitle className="text-primary font-black uppercase italic">Edit Member</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid gap-2">
              <Label className="text-[10px] uppercase font-black">Role</Label>
              <Select value={newEmp.role} onValueChange={(val: any) => setNewEmp({...newEmp, role: val})}>
                <SelectTrigger className="bg-white/5 border-white/10"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-white/10 text-white">
                  <SelectItem value="Super Admin">Super Admin</SelectItem>
                  <SelectItem value="VVIP">VVIP</SelectItem>
                  <SelectItem value="VIP">VIP</SelectItem>
                  <SelectItem value="VIP1">VIP1</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter><Button onClick={handleSaveEmployee} className="w-full bg-primary font-black uppercase italic">Save Changes</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
