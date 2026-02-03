
'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
  useFirestore, 
  useCollection, 
  useMemoFirebase,
  setDocumentNonBlocking,
  deleteDocumentNonBlocking,
  useAuth,
  useUser,
  initiateAnonymousSignIn
} from '@/firebase';
import { collection, doc } from 'firebase/firestore';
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
  Dialog as ShadDialog,
  DialogContent as ShadDialogContent,
  DialogHeader as ShadDialogHeader,
  DialogTitle as ShadDialogTitle,
  DialogTrigger as ShadDialogTrigger,
  DialogFooter as ShadDialogFooter
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, UserPlus, Trash2, Edit2, Users, ShieldCheck, Filter, Search, Crown, Lock, Key, Image as ImageIcon, Sparkles } from 'lucide-react';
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

const ROLE_PRIORITY: Record<string, number> = {
  'Super Admin': 1,
  'VVIP': 2,
  'VIP': 3,
  'VIP1': 4
};

const DEPARTMENTS = [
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
  const { data: employees, isLoading } = useCollection<Employee>(employeesRef);
  
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const [newEmp, setNewEmp] = useState<Partial<Employee>>({
    id: '',
    name: '',
    title: '',
    department: 'MytelPay Executive',
    role: 'VIP',
    status: 'available',
    aiRole: '',
    imageUrl: '',
    chibiImageUrl: ''
  });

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
      e.role === 'Super Admin'
    );

    if (found) {
      setIsAuthorized(true);
      setLoginError('');
      toast({ title: "Authorized", description: `Welcome back, ${found.name}` });
    } else {
      setLoginError('Access Denied. Only Super Admins can access this panel.');
    }
  };

  const sortedAndFilteredEmployees = useMemo(() => {
    if (!employees) return [];
    
    let filtered = [...employees];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(e => 
        e.name.toLowerCase().includes(q) || 
        (e.id && e.id.toLowerCase().includes(q)) ||
        e.department.toLowerCase().includes(q)
      );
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

  const handleSave = () => {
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
      aiRole: newEmp.aiRole || 'AI Explorer'
    };

    setDocumentNonBlocking(doc(db, 'employees', docId), data, { merge: true });
    toast({ title: "Success", description: editingEmployee ? "Participant updated." : "Participant added." });
    setIsDialogOpen(false);
    resetForm();
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this participant?')) {
      deleteDocumentNonBlocking(doc(db, 'employees', id));
      toast({ title: "Deleted", description: "Participant removed from system." });
    }
  };

  const resetForm = () => {
    setNewEmp({ id: '', name: '', title: '', department: 'MytelPay Executive', role: 'VIP', status: 'available', aiRole: '', imageUrl: '', chibiImageUrl: '' });
    setEditingEmployee(null);
  };

  const openEdit = (emp: Employee) => {
    setEditingEmployee(emp);
    setNewEmp(emp);
    setIsDialogOpen(true);
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <Toaster />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-8 border border-primary/20">
            <Lock className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-black text-white italic uppercase tracking-tighter mb-2">Gala Control</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mb-8">Super Admin Authentication</p>
          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/40" />
              <Input
                placeholder="Enter Super Admin ID"
                value={adminIdInput}
                onChange={(e) => setAdminIdInput(e.target.value)}
                className="bg-white/5 border-white/10 h-14 pl-12 text-lg font-bold"
              />
            </div>
            {loginError && <div className="text-destructive text-xs font-bold uppercase tracking-widest">{loginError}</div>}
            <Button type="submit" className="w-full h-14 text-lg font-black bg-primary hover:bg-primary/90 glow-pink uppercase italic tracking-widest">
              Unlock System
            </Button>
            <Link href="/" className="block pt-4">
              <Button variant="ghost" className="text-white/40 text-xs uppercase font-bold tracking-widest">
                <ArrowLeft className="w-3 h-3 mr-2" /> Back to Home
              </Button>
            </Link>
          </form>
        </motion.div>
      </div>
    );
  }

  if (isLoading) return <div className="h-screen bg-background flex items-center justify-center font-black text-primary animate-pulse">LOADING SYSTEM...</div>;

  return (
    <div className="min-h-screen bg-background text-foreground p-8">
      <Toaster />
      <header className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center mb-12 gap-6">
        <div className="flex items-center gap-6">
          <Link href="/">
            <Button variant="ghost" size="icon" className="rounded-full bg-white/5 hover:bg-white/10 text-white">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-4xl font-black italic uppercase tracking-tighter text-white">Gala <span className="text-secondary">Control</span></h1>
            <p className="text-muted-foreground uppercase text-[10px] font-bold tracking-[0.4em]">Super Admin Management Portal</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
          <div className="relative flex-1 md:min-w-[300px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <Input 
              placeholder="Search by name, ID or department..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-white/5 border-white/10 pl-10 h-12"
            />
          </div>
          
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[180px] bg-white/5 border-white/10 text-white font-bold uppercase text-[10px] tracking-widest h-12">
              <SelectValue placeholder="All Roles" />
            </SelectTrigger>
            <SelectContent className="bg-card border-white/10 text-white">
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="Super Admin">Super Admin</SelectItem>
              <SelectItem value="VVIP">VVIP (Board)</SelectItem>
              <SelectItem value="VIP">VIP (Director)</SelectItem>
              <SelectItem value="VIP1">VIP1 (Staff)</SelectItem>
            </SelectContent>
          </Select>

          <ShadDialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if(!open) resetForm(); }}>
            <ShadDialogTrigger asChild>
              <Button className="bg-primary hover:bg-primary/90 glow-pink font-black uppercase italic tracking-widest gap-2 h-12 px-6">
                <UserPlus className="w-4 h-4" /> Add Member
              </Button>
            </ShadDialogTrigger>
            <ShadDialogContent className="bg-card border-white/10 text-white sm:max-w-[600px] max-h-[90vh] overflow-y-auto custom-scrollbar">
              <ShadDialogHeader>
                <ShadDialogTitle className="text-2xl font-black italic uppercase text-primary">
                  {editingEmployee ? 'Update Member' : 'New Participant'}
                </ShadDialogTitle>
              </ShadDialogHeader>
              <div className="grid gap-6 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Official ID</Label>
                    <Input 
                      disabled={!!editingEmployee}
                      value={newEmp.id} 
                      onChange={(e) => setNewEmp({...newEmp, id: e.target.value})} 
                      className="bg-white/5 border-white/10" 
                      placeholder="e.g. 140383"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Full Name</Label>
                    <Input 
                      value={newEmp.name} 
                      onChange={(e) => setNewEmp({...newEmp, name: e.target.value})} 
                      className="bg-white/5 border-white/10" 
                    />
                  </div>
                </div>
                
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Department</Label>
                  <Select value={newEmp.department} onValueChange={(val) => setNewEmp({...newEmp, department: val})}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-white">
                      <SelectValue placeholder="Assign Department" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-white/10 text-white">
                      {DEPARTMENTS.map(dept => (
                        <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Title / Position</Label>
                    <Input 
                      value={newEmp.title} 
                      onChange={(e) => setNewEmp({...newEmp, title: e.target.value})} 
                      className="bg-white/5 border-white/10" 
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Ceremony Role</Label>
                    <Select value={newEmp.role} onValueChange={(val: any) => setNewEmp({...newEmp, role: val})}>
                      <SelectTrigger className="bg-white/5 border-white/10 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-white/10 text-white">
                        <SelectItem value="Super Admin">Super Admin</SelectItem>
                        <SelectItem value="VVIP">VVIP (Board)</SelectItem>
                        <SelectItem value="VIP">VIP (Director)</SelectItem>
                        <SelectItem value="VIP1">VIP1 (Staff)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-white/5">
                  <h3 className="text-xs font-black uppercase tracking-widest text-secondary flex items-center gap-2">
                    <Sparkles className="w-4 h-4" /> AI Persona & Images
                  </h3>
                  
                  <div className="grid gap-2">
                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">AI Role (Persona)</Label>
                    <Input 
                      value={newEmp.aiRole} 
                      onChange={(e) => setNewEmp({...newEmp, aiRole: e.target.value})} 
                      className="bg-white/5 border-white/10" 
                      placeholder="e.g. Code Wizard, Digital Architect..."
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Original Photo URL</Label>
                    <div className="flex gap-2">
                      <Input 
                        value={newEmp.imageUrl} 
                        onChange={(e) => setNewEmp({...newEmp, imageUrl: e.target.value})} 
                        className="bg-white/5 border-white/10 flex-1" 
                        placeholder="Paste image link here"
                      />
                      <div className="w-10 h-10 rounded-md border border-white/10 bg-white/5 flex items-center justify-center shrink-0">
                        {newEmp.imageUrl ? <Image src={newEmp.imageUrl} alt="preview" width={40} height={40} className="object-cover rounded-md" /> : <ImageIcon className="w-4 h-4 text-white/20" />}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">AI Chibi Photo URL</Label>
                    <div className="flex gap-2">
                      <Input 
                        value={newEmp.chibiImageUrl} 
                        onChange={(e) => setNewEmp({...newEmp, chibiImageUrl: e.target.value})} 
                        className="bg-white/5 border-white/10 flex-1" 
                        placeholder="Paste chibi link here"
                      />
                      <div className="w-10 h-10 rounded-md border border-secondary/20 bg-secondary/5 flex items-center justify-center shrink-0">
                        {newEmp.chibiImageUrl ? <Image src={newEmp.chibiImageUrl} alt="preview" width={40} height={40} className="object-cover rounded-md" /> : <Sparkles className="w-4 h-4 text-secondary/20" />}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <ShadDialogFooter>
                <Button onClick={handleSave} className="w-full bg-primary font-black uppercase italic tracking-widest h-14">
                  Save Changes
                </Button>
              </ShadDialogFooter>
            </ShadDialogContent>
          </ShadDialog>
        </div>
      </header>

      <main className="max-w-7xl mx-auto">
        <div className="bg-card/40 backdrop-blur-xl rounded-3xl border border-white/5 overflow-hidden shadow-2xl">
          <Table>
            <TableHeader className="bg-white/5 border-b border-white/5">
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Participant</TableHead>
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">ID</TableHead>
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Persona</TableHead>
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Role</TableHead>
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedAndFilteredEmployees.map((emp) => (
                <TableRow key={emp.id} className="border-white/5 hover:bg-white/5 transition-colors">
                  <TableCell>
                    <div className="flex items-center gap-4 py-2">
                      <div className="flex -space-x-4">
                        <div className="relative w-12 h-12 rounded-xl overflow-hidden border-2 border-white/10 z-10 bg-black">
                          <Image src={emp.imageUrl || `https://picsum.photos/seed/${emp.id}/100/100`} alt={emp.name} fill className="object-cover" />
                        </div>
                        <div className="relative w-12 h-12 rounded-xl overflow-hidden border-2 border-secondary/30 z-0 bg-black">
                          <Image src={emp.chibiImageUrl || `https://picsum.photos/seed/${emp.id}-chibi/100/100`} alt={emp.name} fill className="object-cover" />
                        </div>
                      </div>
                      <div className="pl-2">
                        <div className="font-bold text-white text-lg leading-tight">{emp.name}</div>
                        <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">{emp.title}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-white/60 text-xs">#{emp.id}</TableCell>
                  <TableCell>
                    <div className="text-secondary font-black italic text-xs uppercase tracking-wider">
                      {emp.aiRole || 'No Persona'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                      emp.role === 'Super Admin' ? 'bg-secondary/20 text-secondary border border-secondary/30' :
                      emp.role === 'VVIP' ? 'bg-primary/20 text-primary border border-primary/30' :
                      emp.role === 'VIP' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                      'bg-white/5 text-white/40'
                    }`}>
                      {emp.role === 'Super Admin' ? <ShieldCheck className="w-3 h-3" /> : emp.role === 'VVIP' ? <Crown className="w-3 h-3" /> : <Users className="w-3 h-3" />}
                      {emp.role}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(emp)} className="text-white/40 hover:text-white hover:bg-white/10">
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(emp.id)} className="text-destructive/40 hover:text-destructive hover:bg-destructive/10">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {sortedAndFilteredEmployees.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-muted-foreground uppercase font-bold tracking-widest opacity-50">
                    No matching participants found...
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </main>
      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(237, 0, 140, 0.3);
          border-radius: 10px;
        }
      `}</style>
    </div>
  );
}
