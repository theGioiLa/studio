
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';

export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="max-w-md w-full border-primary/20 bg-card/50 backdrop-blur-xl">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold tracking-tight text-primary">MytelPay Lucky Spin</CardTitle>
          <CardDescription>Select your view to get started</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Link href="/display" className="w-full">
            <Button className="w-full py-8 text-lg font-bold bg-primary hover:bg-primary/90">
              OPEN MAIN DISPLAY
            </Button>
          </Link>
          <Link href="/remote?vipName=Guest" className="w-full">
            <Button variant="outline" className="w-full py-8 text-lg font-bold border-secondary text-secondary hover:bg-secondary/10">
              OPEN VIP REMOTE
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
