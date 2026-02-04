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
  Sparkles,
  Trophy,
  Plus,
  Coins,
  CheckSquare,
  Square,
  AlertTriangle,
  History,
  Activity,
  Database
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
  chibiImageUrl: string;
  aiRole: string;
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

interface Winner {
  id: string;
  employeeId: string;
  name: string;
  prizeName: string;
  prizeIcon: string;
  timestamp: number;
  department: string;
}

const ROLE_PRIORITY: Record<string, number> = {
  'Super Admin': 1,
  'VVIP': 2,
  'VIP': 3,
  'VIP1': 4
};

const DEPARTMENTS = [
  'MytelPay',
  'Board of Directors',
  'MytelPay Executive',
  'IT Center',
  'Business Center',
  'Technical Center',
  'Customer Care',
  'Finance Department',
  'Product Department',
  'Admin Department',
  'B2B',
  'FBB',
  'Public Affairs Department',
  'Business Analysis',
  'Risk Division',
  'Business & Partnership Department'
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
  
  const { data: employees, isLoading: isEmpLoading } = useCollection<Employee>(employeesRef);
  const { data: prizes, isLoading: isPrizesLoading } = useCollection<Prize>(prizesRef);
  const { data: winners, isLoading: isWinnersLoading } = useCollection<Winner>(winnersQuery);
  const { data: gameState } = useDoc(gameStateRef);
  
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [editingPrize, setEditingPrize] = useState<Prize | null>(null);
  
  const [isEmpDialogOpen, setIsEmpDialogOpen] = useState(false);
  const [isPrizeDialogOpen, setIsPrizeDialogOpen] = useState(false);
  
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const [newEmp, setNewEmp] = useState<Partial<Employee>>({
    id: '', name: '', title: '', department: 'MytelPay', role: 'VIP', status: 'available', aiRole: '', imageUrl: '', chibiImageUrl: ''
  });

  const [newPrize, setNewPrize] = useState<Partial<Prize>>({
    id: '', name: '', icon: '🎁', valueMMK: 0, quantity: 1, rank: 3, eligibleEmployeeIds: []
  });

  const [prizeSearchQuery, setPrizeSearchQuery] = useState('');

  useEffect(() => {
    if (!isAuthLoading && !user) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isAuthLoading, auth]);

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!employees) return;

    const found = employees.find(e => 
      e.id.toLowerCase() === adminIdInput.toLowerCase() && 
      (e.role === 'Super Admin' || e.role === 'VVIP')
    );

    if (found) {
      setIsAuthorized(true);
      setLoginError('');
      toast({ title: "Authorized", description: `Welcome back, ${found.name}` });
    } else {
      setLoginError('Access Denied. Only Super Admins or VVIPs can access this panel.');
    }
  };

  const duplicateIds = useMemo(() => {
    if (!employees) return new Set<string>();
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    employees.forEach(e => {
      if (seen.has(e.id)) duplicates.add(e.id);
      seen.add(e.id);
    });
    return duplicates;
  }, [employees]);

  const sortedAndFilteredEmployees = useMemo(() => {
    if (!employees) return [];
    let filtered = [...employees];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(e => e.name.toLowerCase().includes(q) || (e.id && e.id.toLowerCase().includes(q)) || e.department.toLowerCase().includes(q));
    }
    if (roleFilter !== 'all') {
      filtered = filtered.filter(e => e.role === roleFilter);
    }
    return filtered.sort((a, b) => {
      const priorityA = ROLE_PRIORITY[a.role] || 99;
      const priorityB = ROLE_PRIORITY[b.role] || 99;
      if (priorityA !== priorityB) return priorityA - priorityB;
      return a.name.localeCompare(b.name);
    });
  }, [employees, roleFilter, searchQuery]);

  const sortedPrizes = useMemo(() => {
    if (!prizes) return [];
    return [...prizes].sort((a, b) => a.rank - b.rank);
  }, [prizes]);

  const handleSaveEmployee = () => {
    if (!newEmp.name || !newEmp.id) {
      toast({ variant: "destructive", title: "Missing Data", description: "Official ID and Name are required." });
      return;
    }
    const docId = newEmp.id.toString();
    const data = {
      ...newEmp,
      imageUrl: newEmp.imageUrl || `https://picsum.photos/seed/${docId}/400/500`,
      chibiImageUrl: newEmp.chibiImageUrl || `https://picsum.photos/seed/${docId}-chibi/400/500`,
      status: newEmp.status || 'available',
      role: newEmp.role || 'VIP',
      aiRole: newEmp.aiRole || 'Gala Hero'
    };
    setDocumentNonBlocking(doc(db, 'employees', docId), data, { merge: true });
    toast({ title: "Success", description: editingEmployee ? "Participant updated." : "Participant added." });
    setIsEmpDialogOpen(false);
    resetEmpForm();
  };

  const handleSavePrize = () => {
    if (!newPrize.name || !newPrize.id) {
      toast({ variant: "destructive", title: "Missing Data", description: "Prize Name and ID are required." });
      return;
    }
    setDocumentNonBlocking(doc(db, 'prizes', newPrize.id), newPrize, { merge: true });
    toast({ title: "Success", description: "Prize saved." });
    setIsPrizeDialogOpen(false);
    resetPrizeForm();
  };

  const handleDeleteEmployee = (id: string) => {
    if (confirm('Are you sure you want to delete this participant?')) {
      deleteDocumentNonBlocking(doc(db, 'employees', id));
      toast({ title: "Deleted", description: "Participant removed." });
    }
  };

  const handleDeletePrize = (id: string) => {
    if (confirm('Delete this prize tier?')) {
      deleteDocumentNonBlocking(doc(db, 'prizes', id));
      toast({ title: "Deleted", description: "Prize removed." });
    }
  };

  const handleDeleteWinner = (id: string) => {
    if (confirm('Remove this winner from history?')) {
      deleteDocumentNonBlocking(doc(db, 'winners', id));
      toast({ title: "Deleted", description: "Winner record removed." });
    }
  };

  const resetEmpForm = () => {
    setNewEmp({ id: '', name: '', title: '', department: 'MytelPay', role: 'VIP', status: 'available', aiRole: '', imageUrl: '', chibiImageUrl: '' });
    setEditingEmployee(null);
  };

  const resetPrizeForm = () => {
    setNewPrize({ id: '', name: '', icon: '🎁', valueMMK: 0, quantity: 1, rank: 3, eligibleEmployeeIds: [] });
    setEditingPrize(null);
    setPrizeSearchQuery('');
  };

  const openEditEmp = (emp: Employee) => {
    setEditingEmployee(emp);
    setNewEmp(emp);
    setIsEmpDialogOpen(true);
  };

  const openEditPrize = (prize: Prize) => {
    setEditingPrize(prize);
    setNewPrize({ ...prize, eligibleEmployeeIds: prize.eligibleEmployeeIds || [] });
    setIsPrizeDialogOpen(true);
  };

  const togglePrizeEligibility = (empId: string) => {
    const currentList = newPrize.eligibleEmployeeIds || [];
    if (currentList.includes(empId)) {
      setNewPrize({ ...newPrize, eligibleEmployeeIds: currentList.filter(id => id !== empId) });
    } else {
      setNewPrize({ ...newPrize, eligibleEmployeeIds: [...currentList, empId] });
    }
  };

  const toggleRoleSelection = (role: string, roleEmps: Employee[]) => {
    const currentList = newPrize.eligibleEmployeeIds || [];
    const roleIds = roleEmps.map(e => e.id);
    const areAllSelected = roleIds.every(id => currentList.includes(id));

    if (areAllSelected) {
      setNewPrize({ 
        ...newPrize, 
        eligibleEmployeeIds: currentList.filter(id => !roleIds.includes(id)) 
      });
    } else {
      const newList = Array.from(new Set([...currentList, ...roleIds]));
      setNewPrize({ ...newPrize, eligibleEmployeeIds: newList });
    }
  };

  const filteredEmployeesForPrize = useMemo(() => {
    if (!employees) return [];
    if (!prizeSearchQuery) return employees;
    const q = prizeSearchQuery.toLowerCase();
    return employees.filter(e => e.name.toLowerCase().includes(q) || e.id.toLowerCase().includes(q));
  }, [employees, prizeSearchQuery]);

  const groupedEmployeesForWhitelist = useMemo(() => {
    const groups: Record<string, Employee[]> = {
      'Super Admin': [],
      'VVIP': [],
      'VIP': [],
      'VIP1': []
    };
    filteredEmployeesForPrize.forEach(emp => {
      if (groups[emp.role]) {
        groups[emp.role].push(emp);
      }
    });
    return groups;
  }, [filteredEmployeesForPrize]);

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <Toaster />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-sm:px-4">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-8 border border-primary/20">
            <Lock className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-black text-white italic uppercase tracking-tighter mb-2">Gala Control</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mb-8">Admin Authentication</p>
          <form onSubmit={handleAdminLogin} className="space-y-4 max-w-sm mx-auto">
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/40" />
              <Input 
                placeholder="Enter Official ID" 
                value={adminIdInput} 
                onChange={(e) => setAdminIdInput(e.target.value)} 
                className="bg-white/5 border-white/10 h-14 pl-12 text-lg font-bold" 
              />
            </div>
            {loginError && <div className="text-destructive text-xs font-bold uppercase tracking-widest">{loginError}</div>}
            <Button type="submit" className="w-full h-14 text-lg font-black bg-primary hover:bg-primary/90 glow-pink uppercase italic tracking-widest">Unlock System</Button>
            <Link href="/" className="block pt-4">
              <Button variant="ghost" className="text-white/40 text-xs uppercase font-bold tracking-widest"><ArrowLeft className="w-3 h-3 mr-2" /> Back to Home</Button>
            </Link>
          </form>
        </motion.div>
      </div>
    );
  }

  if (isEmpLoading || isPrizesLoading) return <div className="h-screen bg-background flex items-center justify-center font-black text-primary animate-pulse">LOADING SYSTEM...</div>;

  return (
    <div className="min-h-screen bg-background text-foreground p-8 max-sm:p-4">
      <Toaster />
      <header className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center mb-12 gap-6">
        <div className="flex items-center gap-6">
          <Link href="/">
            <Button variant="ghost" size="icon" className="rounded-full bg-white/5 hover:bg-white/10 text-white"><ArrowLeft className="w-5 h-5" /></Button>
          </Link>
          <div>
            <h1 className="text-4xl font-black italic uppercase tracking-tighter text-white">Gala <span className="text-secondary">Control</span></h1>
            <p className="text-muted-foreground uppercase text-[10px] font-bold tracking-[0.4em]">Database & System Inspector</p>
          </div>
        </div>
        <div className="flex gap-4">
          {duplicateIds.size > 0 && (
            <div className="bg-destructive/20 border border-destructive/50 text-destructive text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-full flex items-center gap-2">
              <AlertTriangle className="w-3 h-3" /> Duplicate IDs: {duplicateIds.size}
            </div>
          )}
          <div className="bg-white/5 border border-white/10 text-white/60 text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-full flex items-center gap-2">
            <Database className="w-3 h-3 text-primary" /> Firestore Online
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto">
        <Tabs defaultValue="participants" className="space-y-8">
          <TabsList className="bg-white/5 border border-white/10 p-1 rounded-2xl h-14 max-sm:h-auto max-sm:flex-wrap w-full justify-start overflow-x-auto">
            <TabsTrigger value="participants" className="rounded-xl px-6 font-black uppercase italic tracking-widest text-[10px] data-[state=active]:bg-primary">
              <Users className="w-4 h-4 mr-2" /> Members ({employees?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="prizes" className="rounded-xl px-6 font-black uppercase italic tracking-widest text-[10px] data-[state=active]:bg-secondary data-[state=active]:text-black">
              <Trophy className="w-4 h-4 mr-2" /> Prizes ({prizes?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="winners" className="rounded-xl px-6 font-black uppercase italic tracking-widest text-[10px] data-[state=active]:bg-white data-[state=active]:text-black">
              <History className="w-4 h-4 mr-2" /> Winners ({winners?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="system" className="rounded-xl px-6 font-black uppercase italic tracking-widest text-[10px] data-[state=active]:bg-primary">
              <Activity className="w-4 h-4 mr-2" /> System State
            </TabsTrigger>
          </TabsList>

          <TabsContent value="participants" className="space-y-6">
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative flex-1 md:min-w-[300px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                <Input placeholder="Search participants..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-white/5 border-white/10 pl-10 h-12" />
              </div>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-[180px] bg-white/5 border-white/10 text-white font-bold uppercase text-[10px] h-12">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent className="bg-card border-white/10 text-white">
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="Super Admin">Super Admin</SelectItem>
                  <SelectItem value="VVIP">VVIP</SelectItem>
                  <SelectItem value="VIP">VIP</SelectItem>
                  <SelectItem value="VIP1">VIP1</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={() => { resetEmpForm(); setIsEmpDialogOpen(true); }} className="bg-primary hover:bg-primary/90 glow-pink font-black uppercase italic tracking-widest h-12 px-6 max-sm:w-full">
                <UserPlus className="w-4 h-4 mr-2" /> Add Member
              </Button>
            </div>

            <div className="bg-card/40 backdrop-blur-xl rounded-3xl border border-white/5 overflow-hidden">
              <Table>
                <TableHeader className="bg-white/5 border-b border-white/5">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14 w-12 text-center">#</TableHead>
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14 min-w-[200px]">Participant</TableHead>
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">ID</TableHead>
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Status</TableHead>
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Role</TableHead>
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedAndFilteredEmployees.map((emp, index) => (
                    <TableRow key={emp.id} className={`border-white/5 hover:bg-white/5 ${duplicateIds.has(emp.id) ? 'bg-destructive/10' : ''}`}>
                      <TableCell className="text-center font-bold text-white/40 text-xs">{index + 1}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-4 py-2">
                          <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-white/10 shrink-0">
                            <Image src={emp.imageUrl || `https://picsum.photos/seed/${emp.id}/100/100`} alt={emp.name} fill className="object-cover" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-white text-lg leading-tight truncate">{emp.name}</div>
                            <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest truncate">{emp.department}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className={`font-mono text-xs ${duplicateIds.has(emp.id) ? 'text-destructive font-black' : 'text-white/60'}`}>
                        #{emp.id}
                      </TableCell>
                      <TableCell>
                        <div className={`text-[10px] font-black uppercase tracking-widest ${emp.status === 'won' ? 'text-secondary' : 'text-green-500'}`}>
                          {emp.status}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                          emp.role === 'Super Admin' ? 'bg-secondary/20 text-secondary border border-secondary/30' :
                          emp.role === 'VVIP' ? 'bg-primary/20 text-primary border border-primary/30' :
                          'bg-white/5 text-white/40'
                        }`}>
                          {emp.role}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => openEditEmp(emp)} className="text-white/40 hover:text-white"><Edit2 className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteEmployee(emp.id)} className="text-destructive/40 hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="prizes" className="space-y-6">
            <div className="flex justify-between items-center">
               <h2 className="text-2xl font-black italic uppercase text-secondary">Award Inventory</h2>
               <Button onClick={() => { resetPrizeForm(); setIsPrizeDialogOpen(true); }} className="bg-secondary hover:bg-secondary/90 text-black font-black uppercase italic tracking-widest h-12">
                 <Plus className="w-4 h-4 mr-2" /> Add Prize Tier
               </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {sortedPrizes.map((prize) => (
                <div key={prize.id} className="bg-card/40 border border-white/5 rounded-[2rem] p-6 hover:border-secondary/30 transition-all group relative overflow-hidden">
                  <div className="flex justify-between items-start mb-6">
                    <div className="w-14 h-14 bg-secondary/10 rounded-2xl flex items-center justify-center text-3xl">
                      {prize.icon}
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" onClick={() => openEditPrize(prize)} className="text-white/40 hover:text-white"><Edit2 className="w-4 h-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDeletePrize(prize.id)} className="text-destructive/40 hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>
                    </div>
                  </div>
                  <h3 className="text-xl font-black italic uppercase text-white mb-2">{prize.name}</h3>
                  <div className="flex items-center gap-2 text-secondary font-black text-2xl mb-4">
                    <Coins className="w-5 h-5" />
                    {prize.valueMMK.toLocaleString()} MMK
                  </div>
                  <div className="space-y-3 pt-4 border-t border-white/5">
                    <div className="flex justify-between items-center">
                      <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Quantity</div>
                      <div className="px-4 py-1 bg-white/5 rounded-full font-black text-white">{prize.quantity}</div>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Whitelist</div>
                      <div className="text-xs font-bold text-secondary">
                        {prize.eligibleEmployeeIds?.length ? `${prize.eligibleEmployeeIds.length} Selected` : 'Global'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="winners" className="space-y-6">
            <h2 className="text-2xl font-black italic uppercase text-white">Award History (Winners Collection)</h2>
            <div className="bg-card/40 backdrop-blur-xl rounded-3xl border border-white/5 overflow-hidden">
              <Table>
                <TableHeader className="bg-white/5 border-b border-white/5">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Winner</TableHead>
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Prize</TableHead>
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Department</TableHead>
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Time</TableHead>
                    <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {winners?.map((winner) => (
                    <TableRow key={winner.id} className="border-white/5 hover:bg-white/5">
                      <TableCell className="font-bold text-white">{winner.name} <span className="text-white/40 text-[10px] font-mono ml-2">#{winner.employeeId}</span></TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{winner.prizeIcon}</span>
                          <span className="text-xs font-black uppercase text-secondary">{winner.prizeName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-white/60 font-bold uppercase tracking-widest">{winner.department}</TableCell>
                      <TableCell className="text-[10px] text-white/40 font-mono">
                        {new Date(winner.timestamp).toLocaleTimeString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteWinner(winner.id)} className="text-destructive/40 hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {winners?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-12 text-white/20 uppercase font-black tracking-widest">No awards recorded yet</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="system" className="space-y-6">
            <h2 className="text-2xl font-black italic uppercase text-primary">Game State Inspector</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-card/40 border border-white/5 rounded-3xl p-8 space-y-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className={`w-3 h-3 rounded-full ${gameState?.isSpinning ? 'bg-primary animate-pulse' : 'bg-white/20'}`} />
                  <h3 className="text-xl font-black italic uppercase text-white">Live Status</h3>
                </div>
                
                <div className="grid gap-4">
                  <div className="flex justify-between items-center p-4 bg-white/5 rounded-2xl">
                    <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Spinning</span>
                    <span className={`text-xs font-black uppercase ${gameState?.isSpinning ? 'text-primary' : 'text-white/20'}`}>{gameState?.isSpinning ? 'YES' : 'NO'}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 bg-white/5 rounded-2xl">
                    <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Show Result</span>
                    <span className={`text-xs font-black uppercase ${gameState?.showResult ? 'text-secondary' : 'text-white/20'}`}>{gameState?.showResult ? 'YES' : 'NO'}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 bg-white/5 rounded-2xl">
                    <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Triggered By</span>
                    <span className="text-xs font-black uppercase text-white">{gameState?.triggerBy || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 bg-white/5 rounded-2xl">
                    <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Target Winner ID</span>
                    <span className="text-xs font-mono font-black text-secondary">{gameState?.currentWinnerId || 'IDLE'}</span>
                  </div>
                </div>
              </div>

              <div className="bg-card/40 border border-white/5 rounded-3xl p-8">
                 <h3 className="text-xl font-black italic uppercase text-white mb-6">Database Statistics</h3>
                 <div className="space-y-4">
                    <div className="p-4 bg-white/5 rounded-2xl flex justify-between items-center">
                       <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Total Employees</span>
                       <span className="text-xl font-black text-white">{employees?.length || 0}</span>
                    </div>
                    <div className="p-4 bg-white/5 rounded-2xl flex justify-between items-center">
                       <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Available Pool</span>
                       <span className="text-xl font-black text-green-500">{employees?.filter(e => e.status === 'available').length || 0}</span>
                    </div>
                    <div className="p-4 bg-white/5 rounded-2xl flex justify-between items-center">
                       <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Total Prizes</span>
                       <span className="text-xl font-black text-secondary">{prizes?.length || 0}</span>
                    </div>
                    <div className="p-4 bg-white/5 rounded-2xl flex justify-between items-center">
                       <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Awarded winners</span>
                       <span className="text-xl font-black text-white">{winners?.length || 0}</span>
                    </div>
                 </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Employee Dialog */}
      <Dialog open={isEmpDialogOpen} onOpenChange={setIsEmpDialogOpen}>
        <DialogContent className="bg-card border-white/10 text-white sm:max-w-[600px] overflow-hidden flex flex-col p-0 max-h-[90vh]">
          <DialogHeader className="p-6 border-b border-white/5 shrink-0">
            <DialogTitle className="text-2xl font-black italic uppercase text-primary">{editingEmployee ? 'Update Member' : 'New Participant'}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6">
            <div className="grid gap-6 py-4">
              <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Official ID</Label>
                  <Input 
                    disabled={!!editingEmployee} 
                    value={newEmp.id || ''} 
                    onChange={(e) => setNewEmp({...newEmp, id: e.target.value})} 
                    className={`bg-white/5 border-white/10 ${!editingEmployee && duplicateIds.has(newEmp.id || '') ? 'border-destructive' : ''}`} 
                  />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Full Name</Label>
                  <Input value={newEmp.name || ''} onChange={(e) => setNewEmp({...newEmp, name: e.target.value})} className="bg-white/5 border-white/10" />
                </div>
              </div>
              <div className="grid gap-2">
                <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Department</Label>
                <Select value={newEmp.department || 'MytelPay'} onValueChange={(val) => setNewEmp({...newEmp, department: val})}>
                  <SelectTrigger className="bg-white/5 border-white/10">{newEmp.department || 'Assign Dept'}</SelectTrigger>
                  <SelectContent className="bg-card border-white/10 text-white">{DEPARTMENTS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Title</Label>
                  <Input value={newEmp.title || ''} onChange={(e) => setNewEmp({...newEmp, title: e.target.value})} className="bg-white/5 border-white/10" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Role</Label>
                  <Select value={newEmp.role || 'VIP'} onValueChange={(val: any) => setNewEmp({...newEmp, role: val})}>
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
              <div className="grid gap-4">
                 <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Original Photo URL</Label>
                  <div className="flex gap-2">
                    <Input value={newEmp.imageUrl || ''} onChange={(e) => setNewEmp({...newEmp, imageUrl: e.target.value})} className="bg-white/5 border-white/10 flex-1" placeholder="Paste URL..." />
                    <div className="w-10 h-10 rounded-md border border-white/10 bg-white/5 flex items-center justify-center shrink-0 overflow-hidden">
                      {newEmp.imageUrl ? <Image src={newEmp.imageUrl} alt="preview" width={40} height={40} className="object-cover" /> : <ImageIcon className="w-4 h-4 text-white/20" />}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter className="p-6 border-t border-white/5 shrink-0">
            <Button onClick={handleSaveEmployee} className="w-full bg-primary font-black uppercase italic tracking-widest h-14">Save Member</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Prize Dialog */}
      <Dialog open={isPrizeDialogOpen} onOpenChange={setIsPrizeDialogOpen}>
        <DialogContent className="bg-card border-white/10 text-white sm:max-w-[750px] max-h-[90vh] flex flex-col p-0 overflow-hidden">
          <div className="p-6 border-b border-white/5 shrink-0">
            <DialogTitle className="text-2xl font-black italic uppercase text-secondary">Manage Prize Tier</DialogTitle>
          </div>
          
          <div className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-8">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Prize ID</Label>
                  <Input value={newPrize.id || ''} onChange={(e) => setNewPrize({...newPrize, id: e.target.value})} className="bg-white/5 border-white/10" placeholder="e.g. prize-1st" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Emoji Icon</Label>
                  <Input value={newPrize.icon || ''} onChange={(e) => setNewPrize({...newPrize, icon: e.target.value})} className="bg-white/5 border-white/10" />
                </div>
              </div>
              
              <div className="grid gap-2">
                <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Prize Name</Label>
                <Input value={newPrize.name || ''} onChange={(e) => setNewPrize({...newPrize, name: e.target.value})} className="bg-white/5 border-white/10" />
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Value (MMK)</Label>
                  <Input type="number" value={newPrize.valueMMK ?? 0} onChange={(e) => setNewPrize({...newPrize, valueMMK: Number(e.target.value)})} className="bg-white/5 border-white/10" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Quantity</Label>
                  <Input type="number" value={newPrize.quantity ?? 0} onChange={(e) => setNewPrize({...newPrize, quantity: Number(e.target.value)})} className="bg-white/5 border-white/10" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Rank (1=Top)</Label>
                  <Input type="number" value={newPrize.rank ?? 0} onChange={(e) => setNewPrize({...newPrize, rank: Number(e.target.value)})} className="bg-white/5 border-white/10" />
                </div>
              </div>

              <div className="space-y-6 pt-4 border-t border-white/5">
                <div className="flex justify-between items-center sticky top-0 bg-card z-10 pb-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-secondary">Eligible Participants (Whitelist)</Label>
                  <div className="text-[9px] uppercase font-black text-white/40">
                    {newPrize.eligibleEmployeeIds?.length || 0} / {employees?.length || 0} SELECTED
                  </div>
                </div>
                
                <div className="relative sticky top-10 bg-card z-10 py-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-white/30" />
                  <Input 
                    placeholder="Quick search..." 
                    value={prizeSearchQuery || ''} 
                    onChange={(e) => setPrizeSearchQuery(e.target.value)}
                    className="bg-white/5 border-white/10 pl-9 h-10 text-xs"
                  />
                </div>

                <div className="space-y-8">
                  {Object.entries(groupedEmployeesForWhitelist).map(([role, emps]) => {
                    if (emps.length === 0) return null;
                    const roleIds = emps.map(e => e.id);
                    const allRoleSelected = roleIds.every(id => newPrize.eligibleEmployeeIds?.includes(id));
                    
                    return (
                      <div key={role} className="space-y-3">
                        <div className="flex justify-between items-center border-b border-white/5 pb-2">
                          <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">{role} ({emps.length})</h4>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={(e) => {
                              e.preventDefault();
                              toggleRoleSelection(role, emps);
                            }}
                            className="h-6 text-[8px] uppercase font-black hover:bg-white/5 text-white/40 hover:text-white"
                          >
                            {allRoleSelected ? (
                              <><CheckSquare className="w-3 h-3 mr-1" /> Deselect All</>
                            ) : (
                              <><Square className="w-3 h-3 mr-1" /> Select All</>
                            )}
                          </Button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {emps.map(emp => {
                            const isSelected = newPrize.eligibleEmployeeIds?.includes(emp.id);
                            return (
                              <div 
                                key={emp.id} 
                                onClick={(e) => {
                                  e.preventDefault();
                                  togglePrizeEligibility(emp.id);
                                }}
                                className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all border ${
                                  isSelected ? 'bg-secondary/10 border-secondary/30' : 'bg-white/5 border-transparent hover:border-white/10'
                                }`}
                              >
                                <Checkbox 
                                  checked={isSelected} 
                                  onCheckedChange={() => togglePrizeEligibility(emp.id)}
                                  onClick={(e) => e.stopPropagation()} 
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="text-[11px] font-bold text-white truncate">{emp.name}</div>
                                  <div className="text-[8px] text-white/40 uppercase font-black truncate">#{emp.id} • {emp.title}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="p-6 border-t border-white/5 bg-card shrink-0">
            <Button onClick={handleSavePrize} className="w-full bg-secondary text-black font-black uppercase italic tracking-widest h-14 rounded-2xl glow-gold">
              Save Prize Tier
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
