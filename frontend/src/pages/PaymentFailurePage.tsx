import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { XCircle, RefreshCw, Home } from 'lucide-react';
import { Link, useSearch } from '@tanstack/react-router';
import { useGetStripeSessionStatus } from '../hooks/useQueries';

export function PaymentFailurePage() {
  const search = useSearch({ from: '/payment-failure' }) as { 
    session_id?: string; 
    booking_id?: string; 
  };
  const sessionId = search.session_id;
  const bookingId = search.booking_id;
  
  const { data: sessionStatus } = useGetStripeSessionStatus(sessionId || '');

  return (
    <div className="max-w-md mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-destructive">Payment Failed</h1>
      </div>

      <Card>
        <CardHeader className="text-center">
          <CardTitle className="flex items-center justify-center gap-2 text-destructive">
            <XCircle className="h-6 w-6" />
            Payment Not Completed
          </CardTitle>
          <CardDescription>
            Your payment could not be processed. Your booking is still pending.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center space-y-2">
            {bookingId && (
              <p className="text-sm text-muted-foreground">
                Booking ID: <span className="font-mono">{bookingId}</span>
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              Don't worry - your booking has been saved and you can try paying again.
            </p>
            <p className="text-sm text-muted-foreground">
              If you continue to experience issues, please contact support.
            </p>
            {sessionStatus && sessionStatus.__kind__ === 'failed' && (
              <p className="text-sm text-destructive">
                Error: {sessionStatus.failed.error}
              </p>
            )}
          </div>
          
          <div className="flex flex-col gap-2">
            <Button asChild>
              <Link to="/my-pages">
                <RefreshCw className="h-4 w-4 mr-2" />
                Try Payment Again
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/">
                <Home className="h-4 w-4 mr-2" />
                Back to Home
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
