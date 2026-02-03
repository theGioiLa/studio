
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Trophy, Tv, Settings2 } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      <div className="mb-12 text-center animate-float">
        <h1 className="text-6xl font-black italic uppercase tracking-tighter text-white mb-2">
          Year-End <span className="text-gold">Review</span>
        </h1>
        <p className="text-secondary font-bold tracking-[0.5em] uppercase text-sm">Awards Ceremony 2025</p>
      </div>

      <Card className="max-w-md w-full gala-card border-white/5 bg-black/40 backdrop-blur-3xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold tracking-tight text-primary uppercase italic">Interactive Portal</CardTitle>
          <CardDescription className="text-white/60 font-medium">Choose your interface to join the celebration</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Link href="/display" className="w-full">
            <Button className="w-full py-10 text-xl font-black bg-primary hover:bg-primary/90 glow-pink uppercase italic tracking-widest gap-4">
              <Tv className="w-6 h-6" /> Open Main Display
            </Button>
          </Link>
          <Link href="/remote" className="w-full">
            <Button variant="outline" className="w-full py-10 text-xl font-black border-secondary/50 text-secondary hover:bg-secondary/10 uppercase italic tracking-widest gap-4">
              <Trophy className="w-6 h-6" /> Open VIP Remote
            </Button>
          </Link>
          
          <div className="pt-4 mt-4 border-t border-white/10">
            <Link href="/admin" className="w-full">
              <Button variant="ghost" className="w-full py-6 text-sm font-black text-white/40 hover:text-white hover:bg-white/5 uppercase italic tracking-[0.2em] gap-2">
                <Settings2 className="w-4 h-4" /> Gala Control Center
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <div className="mt-12 text-white/30 font-bold uppercase tracking-[0.4em] text-xs">
        PAY IT YOUR WAY • MYTELPAY
      </div>
    </div>
  );
}
