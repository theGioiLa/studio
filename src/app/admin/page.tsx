
'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  useFirestore, 
  useCollection, 
  useMemoFirebase,
  setDocumentNonBlocking,
  updateDocumentNonBlocking,
  deleteDocumentNonBlocking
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
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter
} from '@/firebase'; // Using shared dialog logic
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
import { ArrowLeft, UserPlus, Trash2, Edit2, Users, Crown } from 'lucide-react';
import { Toaster } from '@/components/ui/toaster';
import { useToast } from '@/hooks/use-toast';

interface Employee {
  id: string;
  name: string;
  title: string;
  department: string;
  imageUrl: string;
  status: 'available' | 'won';
  role?: string;
}

export default function AdminPage() {
  const db = useFirestore();
  const { toast } = useToast();
  const employeesRef = useMemoFirebase(() => collection(db, 'employees'), [db]);
  const { data: employees, isLoading } = useCollection<Employee>(employeesRef);
  
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  // New employee state
  const [newEmp, setNewEmp] = useState<Partial<Employee>>({
    id: '',
    name: '',
    title: '',
    department: 'MytelPay',
    role: 'Normal',
    status: 'available'
  });

  const handleSave = () => {
    if (!newEmp.name || !newEmp.id) {
      toast({ variant: "destructive", title: "Missing Data", description: "ID and Name are required." });
      return;
    }

    const docId = newEmp.id.toString();
    const data = {
      ...newEmp,
      imageUrl: newEmp.imageUrl || `https://picsum.photos/seed/${docId}/400/500`,
      status: newEmp.status || 'available'
    };

    setDocumentNonBlocking(doc(db, 'employees', docId), data, { merge: true });
    toast({ title: "Success", description: editingEmployee ? "Employee updated." : "Employee added." });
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
    setNewEmp({ id: '', name: '', title: '', department: 'MytelPay', role: 'Normal', status: 'available' });
    setEditingEmployee(null);
  };

  const openEdit = (emp: Employee) => {
    setEditingEmployee(emp);
    setNewEmp(emp);
    setIsDialogOpen(true);
  };

  if (isLoading) return <div className="h-screen bg-background flex items-center justify-center font-black text-primary animate-pulse">LOADING DASHBOARD...</div>;

  return (
    <div className="min-h-screen bg-background text-foreground p-8">
      <Toaster />
      <header className="max-w-7xl mx-auto flex justify-between items-center mb-12">
        <div className="flex items-center gap-6">
          <Link href="/remote">
            <Button variant="ghost" size="icon" className="rounded-full bg-white/5 hover:bg-white/10 text-white">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-4xl font-black italic uppercase tracking-tighter text-white">System <span className="text-secondary">Control</span></h1>
            <p className="text-muted-foreground uppercase text-[10px] font-bold tracking-[0.4em]">Manage Gala Participants</p>
          </div>
        </div>

        <ShadDialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if(!open) resetForm(); }}>
          <ShadDialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 glow-pink font-black uppercase italic tracking-widest gap-2 h-12 px-6">
              <UserPlus className="w-4 h-4" /> Add Participant
            </Button>
          </ShadDialogTrigger>
          <ShadDialogContent className="bg-card border-white/10 text-white sm:max-w-[500px]">
            <ShadDialogHeader>
              <ShadDialogTitle className="text-2xl font-black italic uppercase text-primary">
                {editingEmployee ? 'Edit Participant' : 'Add New Participant'}
              </ShadDialogTitle>
            </ShadDialogHeader>
            <div className="grid gap-6 py-4">
              <div className="grid gap-2">
                <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Official Employee ID</Label>
                <Input 
                  disabled={!!editingEmployee}
                  value={newEmp.id} 
                  onChange={(e) => setNewEmp({...newEmp, id: e.target.value})} 
                  className="bg-white/5 border-white/10" 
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
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Position/Title</Label>
                  <Input 
                    value={newEmp.title} 
                    onChange={(e) => setNewEmp({...newEmp, title: e.target.value})} 
                    className="bg-white/5 border-white/10" 
                  />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Gala Role</Label>
                  <Select value={newEmp.role} onValueChange={(val) => setNewEmp({...newEmp, role: val})}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-white/10 text-white">
                      <SelectItem value="Normal">Normal Participant</SelectItem>
                      <SelectItem value="VIP">VIP (2 Spins)</SelectItem>
                      <SelectItem value="VVIP">VVIP (Unlimited)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <ShadDialogFooter>
              <Button onClick={handleSave} className="w-full bg-primary font-black uppercase italic tracking-widest h-14">
                Save Participant
              </Button>
            </ShadDialogFooter>
          </ShadDialogContent>
        </ShadDialog>
      </header>

      <main className="max-w-7xl mx-auto">
        <div className="bg-card/40 backdrop-blur-xl rounded-3xl border border-white/5 overflow-hidden shadow-2xl">
          <Table>
            <TableHeader className="bg-white/5 border-b border-white/5">
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Participant</TableHead>
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Official ID</TableHead>
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Department</TableHead>
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14">Gala Role</TableHead>
                <TableHead className="text-[10px] uppercase font-black tracking-widest text-muted-foreground h-14 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees?.map((emp) => (
                <TableRow key={emp.id} className="border-white/5 hover:bg-white/5 transition-colors">
                  <TableCell>
                    <div className="flex items-center gap-4 py-2">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-white/10">
                        <Image src={emp.imageUrl} alt={emp.name} fill className="object-cover" />
                      </div>
                      <div>
                        <div className="font-bold text-white text-lg leading-tight">{emp.name}</div>
                        <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">{emp.title}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-white/60 text-xs">#{emp.id}</TableCell>
                  <TableCell className="text-white/80 font-medium">{emp.department}</TableCell>
                  <TableCell>
                    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                      emp.role === 'VVIP' ? 'bg-secondary/20 text-secondary border border-secondary/30' :
                      emp.role === 'VIP' ? 'bg-primary/20 text-primary border border-primary/30' :
                      'bg-white/5 text-white/40'
                    }`}>
                      {emp.role === 'VVIP' ? <Crown className="w-3 h-3" /> : <Users className="w-3 h-3" />}
                      {emp.role || 'Normal'}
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
            </TableBody>
          </Table>
        </div>
      </main>
    </div>
  );
}
