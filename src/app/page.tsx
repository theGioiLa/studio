import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      <div className="mb-12 text-center animate-float">
        <h1 className="text-6xl font-black italic uppercase tracking-tighter text-white mb-2">
          Year-End <span className="text-gold">Review</span>
        </h1>
        <p className="text-secondary font-bold tracking-[0.5em] uppercase text-sm">Awards Ceremony 2025</p>
      </div>

      <Card className="max-w-md w-full gala-card">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold tracking-tight text-primary uppercase italic">Interactive Portal</CardTitle>
          <CardDescription className="text-white/60">Choose your interface to join the celebration</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <Link href="/display" className="w-full">
            <Button className="w-full py-10 text-xl font-black bg-primary hover:bg-primary/90 glow-pink uppercase italic tracking-widest">
              Open Main Display
            </Button>
          </Link>
          <Link href="/remote?vipName=VIP Guest" className="w-full">
            <Button variant="outline" className="w-full py-10 text-xl font-black border-secondary text-secondary hover:bg-secondary/10 uppercase italic tracking-widest">
              Open VIP Remote
            </Button>
          </Link>
        </CardContent>
      </Card>

      <div className="mt-12 text-white/30 font-bold uppercase tracking-[0.4em] text-xs">
        PAY IT YOUR WAY
      </div>
    </div>
  );
}