import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle, Calendar, Home, Loader2 } from 'lucide-react';
import { Link, useSearch } from '@tanstack/react-router';
import { toast } from 'sonner';
import { useGetStripeSessionStatus, useUpdateBookingPaymentStatus, useGetBookings } from '../hooks/useQueries';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { PaymentStatus, type Booking } from '../backend';

export function PaymentSuccessPage() {
  const search = useSearch({ from: '/payment-success' }) as { 
    session_id?: string; 
    booking_id?: string; 
  };
  const sessionId = search.session_id;
  const bookingId = search.booking_id;
  const [isProcessingPayment, setIsProcessingPayment] = useState(true);
  const [paymentProcessed, setPaymentProcessed] = useState(false);
  
  const { identity } = useInternetIdentity();
  const { data: sessionStatus } = useGetStripeSessionStatus(sessionId || '');
  const { data: allBookings } = useGetBookings();
  const updateBookingPaymentStatus = useUpdateBookingPaymentStatus();

  const isAuthenticated = !!identity && !identity.getPrincipal().isAnonymous();

  useEffect(() => {
    // Only proceed if we have the required data and haven't processed yet
    if (bookingId && isAuthenticated && !paymentProcessed) {
      // If we have a session ID, wait for session status
      if (sessionId && !sessionStatus) {
        return;
      }
      
      // If we have all bookings data, proceed with payment update
      if (allBookings) {
        handlePaymentSuccess();
      }
    }
  }, [sessionId, bookingId, isAuthenticated, sessionStatus, allBookings, paymentProcessed]);

  const findBookingById = (bookings: Booking[], id: string): Booking | null => {
    return bookings.find(booking => booking.id === id) || null;
  };

  const handlePaymentSuccess = async () => {
    if (!bookingId || !isAuthenticated || !allBookings || paymentProcessed) {
      return;
    }

    // Find and log the booking BEFORE updating
    const bookingBeforeUpdate = findBookingById(allBookings, bookingId);
    
    if (!bookingBeforeUpdate) {
      toast.error('Booking not found. Please contact support.');
      setIsProcessingPayment(false);
      return;
    }

    // Check if session status indicates failure (if we have a session)
    if (sessionId && sessionStatus && sessionStatus.__kind__ === 'failed') {
      toast.error('Payment verification failed');
      setIsProcessingPayment(false);
      return;
    }
    
    try {
      // ALWAYS call the backend mutation to update payment status
      await updateBookingPaymentStatus.mutateAsync({
        bookingId,
        newStatus: PaymentStatus.cardpaid
      });
      
      toast.success('Payment completed successfully!');
      setPaymentProcessed(true);
      setIsProcessingPayment(false);
      
    } catch (error) {
      toast.error('Payment was successful but there was an issue updating your booking. Please contact support.');
      setIsProcessingPayment(false);
    }
  };

  // Handle case where user is not authenticated
  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-destructive">Authentication Required</h1>
        </div>
        <Card>
          <CardContent className="text-center py-8">
            <p className="text-muted-foreground">
              You must be logged in to complete the payment process.
            </p>
            <Button asChild className="mt-4">
              <Link to="/">
                <Home className="h-4 w-4 mr-2" />
                Back to Home
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Handle case where booking ID is missing
  if (!bookingId) {
    return (
      <div className="max-w-md mx-auto space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-destructive">Invalid Payment Link</h1>
        </div>
        <Card>
          <CardContent className="text-center py-8">
            <p className="text-muted-foreground">
              This payment link is invalid or missing booking information.
            </p>
            <Button asChild className="mt-4">
              <Link to="/">
                <Home className="h-4 w-4 mr-2" />
                Back to Home
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show processing state while we update the payment status
  if (isProcessingPayment) {
    return (
      <div className="max-w-md mx-auto space-y-6">
        <div className="text-center">
          <img 
            src="/assets/generated/payment-success-icon.png" 
            alt="Processing Payment" 
            className="w-24 h-24 mx-auto mb-4"
          />
          <h1 className="text-3xl font-bold">Processing Payment...</h1>
        </div>

        <Card>
          <CardContent className="text-center py-8">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">
              Please wait while we verify your payment and update your booking status.
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              Booking ID: {bookingId}
            </p>
            {sessionId && (
              <p className="text-sm text-muted-foreground">
                Session ID: {sessionId}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show success state after payment has been processed
  return (
    <div className="max-w-md mx-auto space-y-6">
      <div className="text-center">
        <img 
          src="/assets/generated/payment-success-icon.png" 
          alt="Payment Success" 
          className="w-24 h-24 mx-auto mb-4"
        />
        <h1 className="text-3xl font-bold text-green-600">Payment Successful!</h1>
      </div>

      <Card>
        <CardHeader className="text-center">
          <CardTitle className="flex items-center justify-center gap-2 text-green-600">
            <CheckCircle className="h-6 w-6" />
            Payment Completed
          </CardTitle>
          <CardDescription>
            Your booking has been confirmed and payment has been processed successfully.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center space-y-2">
            <p className="text-sm text-muted-foreground">
              Booking ID: <span className="font-mono">{bookingId}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              You will receive a confirmation email shortly with your booking details.
            </p>
            <p className="text-sm text-muted-foreground">
              You can view and manage your bookings in the "My Pages" section.
            </p>
          </div>
          
          <div className="flex flex-col gap-2">
            <Button asChild>
              <Link to="/my-pages">
                <Calendar className="h-4 w-4 mr-2" />
                View My Bookings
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
