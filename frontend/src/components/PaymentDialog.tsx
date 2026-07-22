import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CreditCard, Calendar, Clock, MapPin } from 'lucide-react';
import { useCreateCheckoutSession } from '../hooks/useQueries';
import { toast } from 'sonner';
import type { Booking, ShoppingItem } from '../backend';

interface PaymentDialogProps {
  booking: Booking;
  onClose: () => void;
}

function formatTime(timestamp: bigint): string {
  const date = new Date(Number(timestamp) / 1000000);
  return date.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit',
    hour12: false 
  });
}

function formatDate(timestamp: bigint): string {
  const date = new Date(Number(timestamp) / 1000000);
  return date.toLocaleDateString('en-US', { 
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

export function PaymentDialog({ booking, onClose }: PaymentDialogProps) {
  const createCheckoutSession = useCreateCheckoutSession();

  const handlePayment = async () => {
    const shoppingItems: ShoppingItem[] = [{
      productName: `Sports Booking - ${booking.field}`,
      productDescription: `${formatDate(booking.time.start)} at ${formatTime(booking.time.start)}`,
      priceInCents: BigInt(Math.round(booking.price.amount * 100)),
      currency: booking.price.currency.toLowerCase(),
      quantity: BigInt(1),
    }];

    try {
      const baseUrl = `${window.location.protocol}//${window.location.host}`;
      const successUrl = `${baseUrl}/payment-success?booking_id=${booking.id}`;
      const cancelUrl = `${baseUrl}/payment-failure?booking_id=${booking.id}`;
      
      const session = await createCheckoutSession.mutateAsync({
        items: shoppingItems,
        successUrl,
        cancelUrl
      });
      
      window.location.href = session.url;
    } catch (error) {
      toast.error('Failed to create payment session. Please try again.');
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Payment for Booking</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Booking Details */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <span>Field: {booking.field}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span>{formatDate(booking.time.start)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>{formatTime(booking.time.start)} - {formatTime(booking.time.end)}</span>
            </div>
          </div>

          {/* Price */}
          <div className="p-4 bg-muted rounded-lg">
            <div className="flex justify-between items-center">
              <span className="text-lg font-medium">Total Amount:</span>
              <Badge variant="secondary" className="text-lg px-3 py-1">
                {booking.price.amount} {booking.price.currency}
              </Badge>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            You will be redirected to Stripe to complete your payment securely.
          </p>
        </div>

        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handlePayment}
            disabled={createCheckoutSession.isPending}
          >
            <CreditCard className="h-4 w-4 mr-2" />
            {createCheckoutSession.isPending ? 'Processing...' : 'Pay with Card'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
