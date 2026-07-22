import { Link } from '@tanstack/react-router';
import { AlertCircle } from 'lucide-react';
import { useGetBookingsByUser, useGetCallerUserProfile, useIsCallerAdmin, useGetCurrentTime } from '../hooks/useQueries';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { PaymentStatus } from '../backend';

export function UnpaidBookingsNotification() {
  const { identity } = useInternetIdentity();
  const { data: userProfile } = useGetCallerUserProfile();
  const { data: isAdmin = false } = useIsCallerAdmin();
  const { data: bookings = [] } = useGetBookingsByUser(userProfile?.id || '');
  const { data: currentTime } = useGetCurrentTime();
  const { t } = useLanguage();

  const isAuthenticated = !!identity && !identity.getPrincipal().isAnonymous();

  // Don't show for non-authenticated users or admins
  if (!isAuthenticated || isAdmin || !currentTime) {
    return null;
  }

  // Check for future unpaid bookings
  const hasFutureUnpaidBookings = bookings.some(booking => {
    const isFuture = Number(booking.time.end) > Number(currentTime);
    const isUnpaid = booking.status_pay === PaymentStatus.unpaid;
    return isFuture && isUnpaid;
  });

  if (!hasFutureUnpaidBookings) {
    return null;
  }

  return (
    <div className="bg-yellow-50 border-b border-yellow-200">
      <div className="container mx-auto px-4 py-2">
        <Link 
          to="/my-pages" 
          className="flex items-center justify-center gap-2 text-sm text-yellow-800 hover:text-yellow-900 transition-colors"
        >
          <AlertCircle className="h-4 w-4" />
          <span className="font-medium">{t('nav.unpaidBookingsView')}</span>
        </Link>
      </div>
    </div>
  );
}
