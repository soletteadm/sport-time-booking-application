import { Outlet } from '@tanstack/react-router';
import { Navbar } from './Navbar';
import { UnpaidBookingsNotification } from './UnpaidBookingsNotification';

export function RootLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <UnpaidBookingsNotification />
      <main className="flex-1 container mx-auto px-1 md:px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 mt-auto">
        <div className="container mx-auto px-4 py-6">
          <div className="text-center space-y-2">
            <p className="text-sm font-medium">Residencial La Sella</p>
            <p className="text-sm text-muted-foreground">
              Calle Marina Baixa, 9 (03750) Pedreguer, Alicante
            </p>
            <p className="text-sm text-muted-foreground">
              T. (+34) 627 608 563
            </p>
            <p className="text-sm text-muted-foreground">
              <a href="mailto:contacta@lasellatennis.com" className="hover:text-primary transition-colors">
                contacta@lasellatennis.com
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
