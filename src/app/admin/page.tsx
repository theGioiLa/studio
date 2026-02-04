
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
  DialogFooter,
  DialogDescription
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { 
  ArrowLeft, 
  Users, 
  Search, 
  Lock, 
  Trophy,
  Plus,
  Crown,
  UserCheck,
  Activity,
  Edit2,
  ListChecks,
  Trash2,
  Home,
  CheckSquare,
  Square,
  Filter
} from 'lucide-react';
import { Toaster } from '@/components/ui/toaster';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';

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
  const prizesRef = useMemoFirebase(() => query(collection(db, 'prizes'), orderBy('rank', 'asc')), [db]);
  const gameStateRef = useMemoFirebase(() => doc(db, 'gameState', 'current'), [db]);
  const vipUsageRef = useMemoFirebase(() => collection(db, 'vipUsage'), [db]);
  
  const { data: employees } = useCollection<Employee>(employeesRef);
  const { data: prizes } = useCollection<Prize>(prizesRef);
  const { data: gameState } = useDoc<GameState>(gameStateRef);
  const { data: vipUsages } = useCollection<VipUsage>(vipUsageRef);
  
  const [isEmpDialogOpen, setIsEmpDialogOpen] = useState(false);
  const [isPrizeDialogOpen, setIsPrizeDialogOpen] = useState(false);
  const [isWhitelistDialogOpen, setIsWhitelistDialogOpen] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  
  const [editingEmployee, setEditingEmployee] = useState<Partial<Employee>>({});
  const [editingPrize, setEditingPrize] = useState<Partial<Prize>>({});
  const [activeWhitelistPrizeId, setActiveWhitelistPrizeId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [prizeSearchQuery, setPrizeSearchQuery] = useState('');

  useEffect(() => {
    if (!isAuthLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isAuthLoading, auth]);

  const activeWhitelistPrize = useMemo(() => 
    prizes?.find(p => p.id === activeWhitelistPrizeId) || null
  , [prizes, activeWhitelistPrizeId]);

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
    if (!editingEmployee.name || !editingEmployee.id) return;
    const docId = editingEmployee.id.toString();
    setDocumentNonBlocking(doc(db, 'employees', docId), {
      ...editingEmployee,
      imageUrl: editingEmployee.imageUrl || `https://picsum.photos/seed/${docId}/400/500`,
      status: editingEmployee.status || 'available',
      role: editingEmployee.role || 'VIP'
    }, { merge: true });
    setIsEmpDialogOpen(false);
    toast({ title: "Member Saved" });
  };

  const handleDeleteEmployee = () => {
    if (!employeeToDelete) return;
    deleteDocumentNonBlocking(doc(db, 'employees', employeeToDelete.id));
    setEmployeeToDelete(null);
    toast({ title: "Member Deleted", description: "The employee record has been removed." });
  };

  const handleSavePrize = () => {
    if (!editingPrize.name || !editingPrize.id) return;
    const docId = editingPrize.id;
    setDocumentNonBlocking(doc(db, 'prizes', docId), {
      ...editingPrize,
      rank: Number(editingPrize.rank),
      quantity: Number(editingPrize.quantity),
      valueMMK: Number(editingPrize.valueMMK)
    }, { merge: true });
    setIsPrizeDialogOpen(false);
    toast({ title: "Prize Saved" });
  };

  const handleResetWhitelist = () => {
    if (!activeWhitelistPrizeId) return;
    updateDocumentNonBlocking(doc(db, 'prizes', activeWhitelistPrizeId), {
      eligibleEmployeeIds: []
    });
    toast({ title: "Whitelist Reset", description: "All participants removed from whitelist." });
  };

  const toggleWhitelistMember = (empId: string) => {
    if (!activeWhitelistPrize) return;
    const currentWhitelist = activeWhitelistPrize.eligibleEmployeeIds || [];
    const newWhitelist = currentWhitelist.includes(empId)
      ? currentWhitelist.filter(id => id !== empId)
      : [...currentWhitelist, empId];
    
    updateDocumentNonBlocking(doc(db, 'prizes', activeWhitelistPrize.id), {
      eligibleEmployeeIds: newWhitelist
    });
  };

  const toggleRoleWhitelist = (role: string) => {
    if (!activeWhitelistPrize || !employees) return;
    
    const roleEmployeeIds = employees.filter(e => e.role === role).map(e => e.id);
    const currentWhitelist = activeWhitelistPrize.eligibleEmployeeIds || [];
    
    const allRoleInWhitelist = roleEmployeeIds.every(id => currentWhitelist.includes(id));
    
    let newWhitelist: string[];
    if (allRoleInWhitelist) {
      newWhitelist = currentWhitelist.filter(id => !roleEmployeeIds.includes(id));
    } else {
      newWhitelist = Array.from(new Set([...currentWhitelist, ...roleEmployeeIds]));
    }
    
    updateDocumentNonBlocking(doc(db, 'prizes', activeWhitelistPrize.id), {
      eligibleEmployeeIds: newWhitelist
    });
    
    toast({ 
      title: allRoleInWhitelist ? "Removed Role" : "Added Role", 
      description: `${allRoleInWhitelist ? 'Removed all' : 'Added all'} members of role ${role}` 
    });
  };

  const filteredEmployees = useMemo(() => {
    if (!employees) return [];
    return employees.filter(e => {
      const matchesSearch = e.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        e.id.includes(searchQuery) ||
        e.department.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = roleFilter === 'all' || e.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [employees, searchQuery, roleFilter]);

  const employeesByRole = useMemo(() => {
    if (!employees) return {};
    const groups: Record<string, Employee[]> = {
      'Super Admin': [],
      'VVIP': [],
      'VIP': [],
      'VIP1': []
    };
    
    const list = employees.filter(e => 
      e.name.toLowerCase().includes(prizeSearchQuery.toLowerCase()) || 
      e.id.includes(prizeSearchQuery)
    );
    
    list.forEach(emp => {
      if (groups[emp.role]) {
        groups[emp.role].push(emp);
      }
    });
    
    return groups;
  }, [employees, prizeSearchQuery]);

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <Toaster />
        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-8 border border-primary/20 shadow-[0_0_30px_rgba(237,0,140,0.2)]">
          <Lock className="w-10 h-10 text-primary" />
        </div>
        <h1 className="text-3xl font-black text-white italic uppercase mb-8 tracking-tighter">Gala Control</h1>
        <form onSubmit={handleAdminLogin} className="space-y-4 max-w-sm mx-auto w-full">
          <Input placeholder="Enter Official ID" value={adminIdInput} onChange={(e) => setAdminIdInput(e.target.value)} className="bg-white/5 h-14 text-lg font-bold rounded-2xl border-white/10" />
          {loginError && <div className="text-destructive text-[10px] font-black uppercase tracking-widest">{loginError}</div>}
          <Button type="submit" className="w-full h-14 text-lg font-black bg-primary rounded-2xl uppercase italic tracking-widest glow-pink">Unlock System</Button>
          
          <div className="flex justify-center pt-2">
            <Link href="/">
              <Button variant="ghost" type="button" className="text-white/20 hover:text-white/60 uppercase text-[10px] font-black tracking-[0.2em] gap-2 hover:bg-transparent">
                <Home className="w-3 h-3" /> Back to Home
              </Button>
            </Link>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground p-8 max-sm:p-4">
      <Toaster />
      <header className="max-w-7xl mx-auto flex justify-between items-center mb-12">
        <div className="flex items-center gap-6">
          <Link href="/"><Button variant="ghost" size="icon" className="rounded-full bg-white/5 border border-white/10"><ArrowLeft className="w-5 h-5" /></Button></Link>
          <h1 className="text-4xl font-black italic uppercase text-white tracking-tighter">Gala <span className="text-secondary">Control</span></h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto">
        <Tabs defaultValue="turns" className="space-y-8">
          <TabsList className="bg-white/5 border border-white/10 p-1 rounded-2xl h-14 w-fit">
            <TabsTrigger value="turns" className="rounded-xl px-6 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-primary">
              <Crown className="w-4 h-4 mr-2" /> VVIP Turns
            </TabsTrigger>
            <TabsTrigger value="participants" className="rounded-xl px-6 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-primary">
              <Users className="w-4 h-4 mr-2" /> Members
            </TabsTrigger>
            <TabsTrigger value="prizes" className="rounded-xl px-6 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-primary">
              <Trophy className="w-4 h-4 mr-2" /> Prizes
            </TabsTrigger>
          </TabsList>

          <TabsContent value="turns" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-card/40 border border-white/5 rounded-[2.5rem] p-8 backdrop-blur-3xl">
                <h2 className="text-xl font-black italic uppercase text-secondary mb-6 flex items-center gap-2">
                  <UserCheck className="w-5 h-5" /> Active Controller
                </h2>
                <div className="space-y-4">
                  <div className={`p-6 rounded-2xl border-2 transition-all ${!gameState?.activeVip ? 'border-primary/40 bg-primary/5' : 'border-white/5 bg-white/5 opacity-50'}`}>
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-white uppercase italic text-sm">Release Control</span>
                      <Button 
                        variant={!gameState?.activeVip ? 'default' : 'ghost'} 
                        onClick={() => handleSetActiveVip(null)} 
                        className="h-10 px-6 text-[10px] font-black uppercase tracking-widest"
                      >
                        Release
                      </Button>
                    </div>
                  </div>
                  {vvipEmployees.map(vvip => {
                    const isActive = gameState?.activeVip === vvip.id;
                    const usage = vipUsages?.find(u => u.id === vvip.id);
                    return (
                      <div key={vvip.id} className={`p-6 rounded-2xl border-2 transition-all ${isActive ? 'border-secondary bg-secondary/10 glow-gold' : 'border-white/5 bg-white/5'}`}>
                        <div className="flex justify-between items-center mb-4">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white/10 shadow-xl">
                              <Image src={vvip.imageUrl || `https://picsum.photos/seed/${vvip.id}/100/100`} alt={vvip.name} width={48} height={48} className="object-cover" />
                            </div>
                            <div>
                              <div className="font-black text-white italic">{vvip.name}</div>
                              <div className="text-[10px] text-white/40 font-bold uppercase tracking-widest">ID: #{vvip.id}</div>
                            </div>
                          </div>
                          <Button 
                            variant={isActive ? 'secondary' : 'outline'} 
                            onClick={() => handleSetActiveVip(vvip.id)}
                            className="h-10 px-6 text-[10px] font-black uppercase tracking-widest"
                          >
                            {isActive ? 'Active' : 'Assign'}
                          </Button>
                        </div>
                        <div className="flex items-center justify-between pt-4 border-t border-white/5">
                           <div className="text-[10px] font-black text-white/40 uppercase tracking-widest">Quota: {usage?.spinCount || 0} / {usage?.maxSpins || 0}</div>
                           <div className="flex items-center gap-2">
                             <Input 
                              type="number" 
                              className="w-16 h-8 bg-black/20 text-xs border-white/10 font-bold text-center" 
                              value={usage?.maxSpins ?? 0}
                              onChange={(e) => handleSetMaxSpins(vvip.id, parseInt(e.target.value) || 0)}
                             />
                             <span className="text-[9px] uppercase font-bold text-white/20">Max</span>
                           </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-card/40 border border-white/5 rounded-[2.5rem] p-8 backdrop-blur-3xl">
                <h2 className="text-xl font-black italic uppercase text-primary mb-6 flex items-center gap-2">
                  <Activity className="w-5 h-5" /> Gala Health
                </h2>
                <div className="space-y-4">
                  <div className="p-6 bg-white/5 rounded-2xl border border-white/5 space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black uppercase text-white/40 tracking-widest">Sync Status</span>
                      <span className="text-xs font-black uppercase text-green-500 flex items-center gap-2"><div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"/> Online</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black uppercase text-white/40 tracking-widest">Wheel Mode</span>
                      <span className={`text-xs font-black uppercase ${gameState?.isSpinning ? 'text-primary' : 'text-white/60'}`}>{gameState?.isSpinning ? 'SPINNING' : 'IDLE'}</span>
                    </div>
                    <div className="flex justify-between items-center pt-4 border-t border-white/5">
                      <span className="text-[10px] font-black uppercase text-white/40 tracking-widest">Controller</span>
                      <span className="text-xs font-black text-secondary uppercase italic">{employees?.find(e => e.id === gameState?.activeVip)?.name || 'NO ASSIGNMENT'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="participants">
            <div className="bg-card/40 border border-white/5 rounded-[2.5rem] p-8 backdrop-blur-3xl">
              <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
                <div className="flex items-center gap-4 flex-1 min-w-[300px]">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                    <Input 
                      placeholder="Search Name or ID..." 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-white/5 border-white/10 pl-12 h-12 rounded-xl text-sm"
                    />
                  </div>
                  <div className="w-48">
                    <Select value={roleFilter} onValueChange={setRoleFilter}>
                      <SelectTrigger className="bg-white/5 border-white/10 h-12 rounded-xl text-xs">
                        <div className="flex items-center gap-2">
                          <Filter className="w-3 h-3 text-white/40" />
                          <SelectValue placeholder="All Roles" />
                        </div>
                      </SelectTrigger>
                      <SelectContent className="bg-card border-white/10 text-white">
                        <SelectItem value="all">All Roles</SelectItem>
                        <SelectItem value="Super Admin">Super Admin</SelectItem>
                        <SelectItem value="VVIP">VVIP</SelectItem>
                        <SelectItem value="VIP">VIP</SelectItem>
                        <SelectItem value="VIP1">VIP1</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button onClick={() => { setEditingEmployee({ id: '', name: '', title: '', department: 'MytelPay', role: 'VIP', status: 'available' }); setIsEmpDialogOpen(true); }} className="h-12 px-8 bg-primary font-black uppercase italic tracking-widest rounded-xl">
                  <Plus className="w-4 h-4 mr-2" /> Add Member
                </Button>
              </div>

              <div className="rounded-2xl border border-white/5 overflow-hidden">
                <Table>
                  <TableHeader className="bg-white/5">
                    <TableRow className="border-white/5 hover:bg-transparent">
                      <TableHead className="text-[10px] uppercase font-black tracking-widest py-6 w-12">No.</TableHead>
                      <TableHead className="text-[10px] uppercase font-black tracking-widest py-6">Member Info</TableHead>
                      <TableHead className="text-[10px] uppercase font-black tracking-widest py-6">Position</TableHead>
                      <TableHead className="text-[10px] uppercase font-black tracking-widest py-6">Role</TableHead>
                      <TableHead className="text-[10px] uppercase font-black tracking-widest py-6">Department</TableHead>
                      <TableHead className="text-[10px] uppercase font-black tracking-widest py-6">Status</TableHead>
                      <TableHead className="text-[10px] uppercase font-black tracking-widest py-6 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEmployees.map((emp, index) => (
                      <TableRow key={emp.id} className="border-white/5 hover:bg-white/5">
                        <TableCell className="text-xs font-mono text-white/40">{index + 1}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full overflow-hidden border border-white/10 shrink-0">
                              <Image src={emp.imageUrl || `https://picsum.photos/seed/${emp.id}/100/100`} alt={emp.name} width={40} height={40} className="object-cover" />
                            </div>
                            <div>
                              <div className="font-bold text-white text-sm">{emp.name}</div>
                              <div className="text-[10px] text-white/40 font-mono">#{emp.id}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-bold text-white/80">{emp.title || '-'}</TableCell>
                        <TableCell>
                          <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-md border ${emp.role === 'VVIP' ? 'border-secondary/40 text-secondary bg-secondary/10' : 'border-white/10 text-white/40'}`}>
                            {emp.role}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs font-bold text-white/60">{emp.department}</TableCell>
                        <TableCell>
                          <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-full ${emp.status === 'won' ? 'bg-primary/20 text-primary' : 'bg-green-500/10 text-green-500'}`}>
                            {emp.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => { setEditingEmployee(emp); setIsEmpDialogOpen(true); }} className="hover:bg-primary/20 hover:text-primary"><Edit2 className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="icon" onClick={() => setEmployeeToDelete(emp)} className="hover:bg-destructive/20 hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="prizes">
            <div className="bg-card/40 border border-white/5 rounded-[2.5rem] p-8 backdrop-blur-3xl">
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl font-black italic uppercase text-secondary">Reward Structure</h2>
                <Button onClick={() => { setEditingPrize({ id: `PZ-${Date.now()}`, name: '', icon: '🎁', valueMMK: 0, quantity: 1, rank: 5 }); setIsPrizeDialogOpen(true); }} className="h-12 px-8 bg-secondary text-black font-black uppercase italic tracking-widest rounded-xl hover:bg-secondary/80">
                  <Plus className="w-4 h-4 mr-2" /> New Prize Tier
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {prizes?.map(prize => (
                  <div key={prize.id} className="bg-white/5 border border-white/10 rounded-[2rem] p-6 relative group hover:border-primary/50 transition-all">
                    <div className="flex justify-between items-start mb-6">
                      <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center text-3xl border border-primary/20 shadow-xl">
                        {prize.icon}
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-black uppercase text-white/20 tracking-widest">Rank #{prize.rank}</div>
                        <div className="text-lg font-black text-white italic truncate">{prize.name}</div>
                      </div>
                    </div>
                    <div className="space-y-4 mb-6">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-black uppercase text-white/40 tracking-widest">Quantity</span>
                        <span className="text-sm font-black text-white">{prize.quantity} Units</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-black uppercase text-white/40 tracking-widest">Value</span>
                        <span className="text-sm font-black text-secondary italic">{(prize.valueMMK || 0).toLocaleString()} MMK</span>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-white/5">
                        <span className="text-[10px] font-black uppercase text-white/40 tracking-widest">Whitelist</span>
                        <span className="text-[10px] font-black text-primary uppercase">{prize.eligibleEmployeeIds?.length || 0} Members</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Button variant="outline" size="sm" onClick={() => { setEditingPrize(prize); setIsPrizeDialogOpen(true); }} className="h-10 text-[10px] font-black uppercase tracking-widest border-white/10 hover:bg-white/5">Edit</Button>
                      <Button variant="outline" size="sm" onClick={() => { setActiveWhitelistPrizeId(prize.id); setIsWhitelistDialogOpen(true); }} className="h-10 text-[10px] font-black uppercase tracking-widest border-primary/20 text-primary hover:bg-primary/10">Whitelist</Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Member Editor Dialog */}
      <Dialog open={isEmpDialogOpen} onOpenChange={setIsEmpDialogOpen}>
        <DialogContent className="bg-card border-white/10 text-white rounded-[2rem] max-w-md">
          <DialogHeader><DialogTitle className="text-primary font-black uppercase italic text-2xl tracking-tighter">Member Editor</DialogTitle></DialogHeader>
          <div className="space-y-6 py-6">
            <div className="grid gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Official ID</Label>
                <input value={editingEmployee.id || ''} onChange={(e) => setEditingEmployee({...editingEmployee, id: e.target.value})} className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" placeholder="e.g. 140383" />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Full Name</Label>
                <input value={editingEmployee.name || ''} onChange={(e) => setEditingEmployee({...editingEmployee, name: e.target.value})} className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Position (Job Title)</Label>
                <input value={editingEmployee.title || ''} onChange={(e) => setEditingEmployee({...editingEmployee, title: e.target.value})} className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" placeholder="e.g. CEO, Manager..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Department</Label>
                  <Select value={editingEmployee.department || 'MytelPay'} onValueChange={(val) => setEditingEmployee({...editingEmployee, department: val})}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-white/10 text-white">
                      {DEPARTMENTS.map(d => <SelectItem key={d} value={d} className="text-xs">{d}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Role</Label>
                  <Select value={editingEmployee.role || 'VIP'} onValueChange={(val: any) => setEditingEmployee({...editingEmployee, role: val})}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-white/10 text-white">
                      <SelectItem value="Super Admin" className="text-xs">Super Admin</SelectItem>
                      <SelectItem value="VVIP" className="text-xs">VVIP</SelectItem>
                      <SelectItem value="VIP" className="text-xs">VIP</SelectItem>
                      <SelectItem value="VIP1" className="text-xs">VIP1</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Avatar URL</Label>
                <input value={editingEmployee.imageUrl || ''} onChange={(e) => setEditingEmployee({...editingEmployee, imageUrl: e.target.value})} className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 text-xs" />
              </div>
            </div>
          </div>
          <DialogFooter><Button onClick={handleSaveEmployee} className="w-full h-14 bg-primary font-black uppercase italic tracking-widest rounded-xl glow-pink">Save Changes</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!employeeToDelete} onOpenChange={(open) => !open && setEmployeeToDelete(null)}>
        <AlertDialogContent className="bg-card border-white/10 text-white rounded-[2rem]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive font-black uppercase italic text-2xl tracking-tighter">Confirm Deletion</AlertDialogTitle>
            <AlertDialogDescription className="text-white/60 font-bold">
              Are you sure you want to remove <span className="text-white italic">{employeeToDelete?.name}</span> from the database? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 border-white/10 rounded-xl font-bold uppercase text-[10px] tracking-widest hover:bg-white/10 text-white">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteEmployee} className="bg-destructive text-white rounded-xl font-black uppercase italic tracking-widest glow-pink">Delete Permanently</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Prize Editor Dialog */}
      <Dialog open={isPrizeDialogOpen} onOpenChange={setIsPrizeDialogOpen}>
        <DialogContent className="bg-card border-white/10 text-white rounded-[2rem] max-w-md">
          <DialogHeader><DialogTitle className="text-secondary font-black uppercase italic text-2xl tracking-tighter">Prize Settings</DialogTitle></DialogHeader>
          <div className="space-y-6 py-6">
            <div className="grid gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Prize ID</Label>
                  <input value={editingPrize.id || ''} disabled className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm opacity-50 cursor-not-allowed" />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Emoji Icon</Label>
                  <input value={editingPrize.icon || ''} onChange={(e) => setEditingPrize({...editingPrize, icon: e.target.value})} className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" placeholder="🎁" />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Tier Name</Label>
                <input value={editingPrize.name || ''} onChange={(e) => setEditingPrize({...editingPrize, name: e.target.value})} className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Rank</Label>
                  <input type="number" value={editingPrize.rank ?? 0} onChange={(e) => setEditingPrize({...editingPrize, rank: parseInt(e.target.value) || 0})} className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Total Quantity</Label>
                  <input type="number" value={editingPrize.quantity ?? 0} onChange={(e) => setEditingPrize({...editingPrize, quantity: parseInt(e.target.value) || 0})} className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-black text-white/40 tracking-widest">Value (MMK)</Label>
                <input type="number" value={editingPrize.valueMMK ?? 0} onChange={(e) => setEditingPrize({...editingPrize, valueMMK: parseInt(e.target.value) || 0})} className="flex h-10 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" />
              </div>
            </div>
          </div>
          <DialogFooter><Button onClick={handleSavePrize} className="w-full h-14 bg-secondary text-black font-black uppercase italic tracking-widest rounded-xl glow-gold">Save Tier</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Whitelist Manager Dialog */}
      <Dialog open={isWhitelistDialogOpen} onOpenChange={setIsWhitelistDialogOpen}>
        <DialogContent className="bg-card border-white/10 text-white rounded-[2.5rem] max-w-3xl h-[80vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="p-8 border-b border-white/5 shrink-0">
            <div className="flex justify-between items-start">
              <div>
                <DialogTitle className="text-secondary font-black uppercase italic text-3xl tracking-tighter">Whitelist Manager</DialogTitle>
                <DialogDescription className="text-white/40 font-bold uppercase tracking-widest text-[10px] mt-2">
                  Assign eligible participants for: <span className="text-white italic">{activeWhitelistPrize?.name}</span>
                </DialogDescription>
              </div>
              <div className="flex items-center gap-4">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={handleResetWhitelist}
                  className="text-[10px] font-black uppercase tracking-widest text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="w-3 h-3 mr-2" /> Reset Whitelist
                </Button>
                <div className="px-6 py-2 bg-primary/10 border border-primary/30 rounded-full text-primary font-black uppercase text-xs tracking-widest">
                  {activeWhitelistPrize?.eligibleEmployeeIds?.length || 0} SELECTED
                </div>
              </div>
            </div>
            <div className="mt-6 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
              <input 
                placeholder="Search candidates..." 
                value={prizeSearchQuery}
                onChange={(e) => setPrizeSearchQuery(e.target.value)}
                className="flex h-12 w-full rounded-xl border border-white/10 bg-white/5 pl-12 pr-4 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
          </DialogHeader>

          <ScrollArea className="flex-1 p-8 pt-0">
            <Accordion type="multiple" defaultValue={['VIP', 'VIP1']} className="space-y-4 pt-8">
              {Object.entries(employeesByRole).map(([role, list]) => (
                <AccordionItem key={role} value={role} className="border-white/5 bg-white/5 rounded-2xl overflow-hidden px-4">
                  <div className="flex justify-between items-center pr-4">
                    <AccordionTrigger className="hover:no-underline font-black uppercase italic text-xs tracking-widest text-white/80 py-4">
                      {role} ({list.length})
                    </AccordionTrigger>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={(e) => { e.stopPropagation(); toggleRoleWhitelist(role); }}
                      className="text-[10px] font-black uppercase tracking-widest text-primary hover:bg-primary/10"
                    >
                      <ListChecks className="w-3 h-3 mr-2" />
                      {list.every(e => activeWhitelistPrize?.eligibleEmployeeIds?.includes(e.id)) ? 'Deselect All' : 'Select All'}
                    </Button>
                  </div>
                  <AccordionContent className="pb-4">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                      {list.map(emp => {
                        const isSelected = activeWhitelistPrize?.eligibleEmployeeIds?.includes(emp.id);
                        return (
                          <button
                            key={emp.id}
                            onClick={() => toggleWhitelistMember(emp.id)}
                            className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left group ${isSelected ? 'bg-primary/10 border-primary/50' : 'bg-black/20 border-white/5 opacity-50 hover:opacity-100'}`}
                          >
                            <div className="shrink-0">
                              {isSelected ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4 text-white/20" />}
                            </div>
                            <div className="overflow-hidden">
                              <div className="text-[11px] font-bold text-white truncate">{emp.name}</div>
                              <div className="text-[9px] font-mono text-white/30">#{emp.id}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </ScrollArea>

          <DialogFooter className="p-8 border-t border-white/5 shrink-0 bg-black/20">
            <Button onClick={() => setIsWhitelistDialogOpen(false)} className="w-full h-14 bg-secondary text-black font-black uppercase italic tracking-widest rounded-xl glow-gold">
              Finish Assignment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
