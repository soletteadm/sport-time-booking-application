import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { useGetPlayingFields, useGetBookings, useGetAllUserProfiles } from '../../hooks/useQueries';
import { useLanguage } from '../../contexts/LanguageContext';
import type { Booking, PlayingField, UserProfile, GameKind, SportKind } from '../../backend';

function getSportLabelKey(sport: SportKind): string {
  if (sport.__kind__ === 'tennis') return 'sport.tennis';
  if (sport.__kind__ === 'padel') return 'sport.padel';
  if (sport.__kind__ === 'badminton') return 'sport.badminton';
  if (sport.__kind__ === 'squash') return 'sport.squash';
  if (sport.__kind__ === 'tableTennis') return 'sport.tableTennis';
  if (sport.__kind__ === 'other') return 'sport.other';
  return 'sport.unknown';
}

function getGameKindLabelKey(game: GameKind): string {
  if (game.__kind__ === 'training') return 'booking.training';
  if (game.__kind__ === 'match') return 'booking.match';
  if (game.__kind__ === 'other') return 'gameKind.other';
  return 'gameKind.unknown';
}

interface BookingDialogProps {
  booking: Booking | null;
  isOpen: boolean;
  onClose: () => void;
}

function BookingDetailsDialog({ booking, isOpen, onClose }: BookingDialogProps) {
  const { t } = useLanguage();
  const { data: allUsers = [] } = useGetAllUserProfiles();
  const { data: allFields = [] } = useGetPlayingFields();

  if (!booking) return null;

  const userProfile = allUsers.find(user => user.id === booking.user);
  const fieldDetails = allFields.find(field => field.id === booking.field);

  const participantNames = booking.participants
    .map(principalId => {
      const user = allUsers.find(u => u.id === principalId.toString());
      return user ? user.name : principalId.toString();
    })
    .filter(Boolean);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('bookingDetails.title')}</DialogTitle>
          <DialogDescription>
            {t('bookingDetails.bookingInfo')}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">{t('bookingDetails.sportKind')}</label>
                <p className="text-sm text-muted-foreground">{t(getSportLabelKey(booking.sport))}</p>
              </div>
              <div>
                <label className="text-sm font-medium">{t('bookingDetails.gameKind')}</label>
                <p className="text-sm text-muted-foreground">{t(getGameKindLabelKey(booking.game))}</p>
              </div>
              <div>
                <label className="text-sm font-medium">{t('book.time')}</label>
                <p className="text-sm text-muted-foreground">
                  {new Date(Number(booking.time.start) / 1000000).toLocaleString()} - {' '}
                  {new Date(Number(booking.time.end) / 1000000).toLocaleTimeString()}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium">{t('bookingDetails.price')}</label>
                <p className="text-sm text-muted-foreground">
                  {booking.price.amount} {booking.price.currency}
                </p>
              </div>
            </div>

            {booking.message && (
              <div>
                <label className="text-sm font-medium">{t('bookingDetails.bookingMessage')}</label>
                <div className="mt-1 p-3 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{booking.message}</p>
                </div>
              </div>
            )}

            {booking.participants.length > 0 && (
              <div>
                <label className="text-sm font-medium">{t('bookingDetails.participants')}</label>
                <div className="mt-1 space-y-1">
                  {participantNames.length > 0 ? (
                    participantNames.map((name, index) => (
                      <p key={index} className="text-sm text-muted-foreground">• {name}</p>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">{t('bookingDetails.noParticipants')}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {userProfile && (
            <div className="space-y-4">
              <label className="text-sm font-medium">{t('bookingDetails.userInfo')}</label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-4">
                <div>
                  <label className="text-xs text-muted-foreground">{t('bookingDetails.name')}</label>
                  <p className="text-sm">{userProfile.name}</p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">{t('bookingDetails.email')}</label>
                  <p className="text-sm">{userProfile.email}</p>
                </div>
              </div>
            </div>
          )}

          {fieldDetails && (
            <div className="space-y-4">
              <label className="text-sm font-medium">{t('bookingDetails.fieldInfo')}</label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-4">
                <div>
                  <label className="text-xs text-muted-foreground">{t('bookingDetails.name')}</label>
                  <p className="text-sm">{fieldDetails.name}</p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">{t('bookingDetails.location')}</label>
                  <p className="text-sm">{fieldDetails.location}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function OverviewTab() {
  const { t } = useLanguage();
  const { data: fields = [] } = useGetPlayingFields();
  const { data: bookings = [] } = useGetBookings();
  const { data: allUsers = [] } = useGetAllUserProfiles();

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [isBookingDialogOpen, setIsBookingDialogOpen] = useState(false);

  const handlePreviousMonth = () => {
    const prevMonth = new Date(currentMonth);
    prevMonth.setMonth(currentMonth.getMonth() - 1);
    setCurrentMonth(prevMonth);
  };

  const handleNextMonth = () => {
    const nextMonth = new Date(currentMonth);
    nextMonth.setMonth(currentMonth.getMonth() + 1);
    setCurrentMonth(nextMonth);
  };

  const daysInMonth = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const days: Date[] = [];
    const daysCount = new Date(year, month + 1, 0).getDate();
    
    for (let day = 1; day <= daysCount; day++) {
      days.push(new Date(year, month, day));
    }
    
    return days;
  }, [currentMonth]);

  const bookingsByDayAndField = useMemo(() => {
    const map = new Map<string, Booking[]>();
    
    bookings.forEach(booking => {
      const bookingDate = new Date(Number(booking.time.start) / 1000000);
      const year = bookingDate.getFullYear();
      const month = bookingDate.getMonth();
      const day = bookingDate.getDate();
      
      if (year === currentMonth.getFullYear() && month === currentMonth.getMonth()) {
        const key = `${day}-${booking.field}`;
        if (!map.has(key)) {
          map.set(key, []);
        }
        map.get(key)!.push(booking);
      }
    });
    
    return map;
  }, [bookings, currentMonth]);

  const getInstructorColor = (booking: Booking): string | null => {
    if (booking.game.__kind__ !== 'training') return null;
    
    const instructor = booking.participants.find(participantId => {
      const user = allUsers.find(u => u.id === participantId.toString());
      return user?.isinstructor;
    });
    
    if (!instructor) return null;
    
    const instructorProfile = allUsers.find(u => u.id === instructor.toString());
    return instructorProfile?.profile_color || null;
  };

  const getBookerName = (booking: Booking): string => {
    const userProfile = allUsers.find(user => user.id === booking.user);
    return userProfile?.name || 'Unknown';
  };

  const handleCellClick = (day: Date, fieldId: string) => {
    const dayNum = day.getDate();
    const key = `${dayNum}-${fieldId}`;
    const dayBookings = bookingsByDayAndField.get(key);
    
    if (dayBookings && dayBookings.length > 0) {
      setSelectedBooking(dayBookings[0]);
      setIsBookingDialogOpen(true);
    }
  };

  const getCellContent = (day: Date, fieldId: string) => {
    const dayNum = day.getDate();
    const key = `${dayNum}-${fieldId}`;
    const dayBookings = bookingsByDayAndField.get(key);
    
    if (!dayBookings || dayBookings.length === 0) {
      return (
        <div className="w-full h-full bg-white border border-gray-200 p-2 text-center text-xs text-gray-400">
          {t('admin.noBooking')}
        </div>
      );
    }
    
    const hasMatch = dayBookings.some(b => b.game.__kind__ === 'match');
    const hasTraining = dayBookings.some(b => b.game.__kind__ === 'training');
    const bookerName = getBookerName(dayBookings[0]);
    
    if (hasMatch && !hasTraining) {
      return (
        <div className="w-full h-full bg-blue-100 border border-blue-300 p-2 text-center text-xs text-blue-800 cursor-pointer hover:bg-blue-200 transition-colors">
          <div className="font-medium truncate">{bookerName}</div>
        </div>
      );
    }
    
    if (hasTraining) {
      const trainingBooking = dayBookings.find(b => b.game.__kind__ === 'training');
      const instructorColor = trainingBooking ? getInstructorColor(trainingBooking) : null;
      
      return (
        <div className="w-full h-full bg-green-50 border border-green-300 p-2 text-center text-xs text-green-800 cursor-pointer hover:bg-green-100 transition-colors relative">
          {instructorColor && (
            <div 
              className="absolute left-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white shadow-sm"
              style={{ backgroundColor: instructorColor }}
              title={t('admin.trainingBooking')}
            />
          )}
          <span className={`font-medium truncate ${instructorColor ? 'ml-6' : ''}`}>
            {bookerName}
          </span>
        </div>
      );
    }
    
    return (
      <div className="w-full h-full bg-gray-100 border border-gray-300 p-2 text-center text-xs text-gray-600">
        <div className="font-medium truncate">{bookerName}</div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            {t('admin.overview')}
          </CardTitle>
          <CardDescription>{t('admin.monthNavigation')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <Button variant="outline" size="sm" onClick={handlePreviousMonth}>
                <ChevronLeft className="h-4 w-4 mr-2" />
                {t('admin.previousMonth')}
              </Button>
              <div className="text-center">
                <div className="font-medium text-lg">
                  {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={handleNextMonth}>
                {t('admin.nextMonth')}
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            </div>

            <div className="border rounded-lg overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-muted">
                    <th className="p-3 text-left font-medium border-r min-w-[100px]">
                      {t('book.date')}
                    </th>
                    {fields.map((field) => (
                      <th key={field.id} className="p-3 text-center font-medium border-r last:border-r-0 min-w-[120px]">
                        <div className="text-sm">{field.name}</div>
                        <div className="text-xs text-muted-foreground">{t(getSportLabelKey(field.sport))}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {daysInMonth.map((day, index) => (
                    <tr key={index} className="border-t hover:bg-muted/50">
                      <td className="p-3 font-medium border-r bg-muted/50">
                        <div>{day.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                        <div className="text-sm text-muted-foreground">
                          {day.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' })}
                        </div>
                      </td>
                      {fields.map((field) => (
                        <td 
                          key={field.id} 
                          className="p-0 border-r last:border-r-0"
                          onClick={() => handleCellClick(day, field.id)}
                        >
                          {getCellContent(day, field.id)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {fields.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                {t('admin.noPlayingFields')}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <BookingDetailsDialog
        booking={selectedBooking}
        isOpen={isBookingDialogOpen}
        onClose={() => {
          setIsBookingDialogOpen(false);
          setSelectedBooking(null);
        }}
      />
    </div>
  );
}
