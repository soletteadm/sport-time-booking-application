import { useState, useMemo, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ChevronLeft, ChevronRight, Calendar, Clock, MapPin, User, Building, Copy, MessageSquare, CreditCard, Trash2, Info, Check } from 'lucide-react';
import { useGetAvailablePlayingFields, useGetTimeSlots, useGetCurrentTime, useGetBookings, useIsCallerAdmin, useGetAllUserProfiles, useUpdateBooking, useCreateCheckoutSession, useUpdateBookingState, useDeleteBooking } from '../hooks/useQueries';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { useFileUrl } from '../blob-storage/FileStorage';
import { BookingDialog } from '../components/BookingDialog';
import { toast } from 'sonner';
import { PaymentStatus, BookingState } from '../backend';
import { getWeekStart, getWeekNumber, formatTime, formatTimeFromBigInt, formatDate, generateTimeSlotHours } from '../lib/dateUtils';
import type { PlayingField, TimeSlot, Booking, UserProfile, GameKind, ShoppingItem, SportKind } from '../backend';

function getGameKindLabel(game: GameKind): string {
  if (game.__kind__ === 'training') return 'Training';
  if (game.__kind__ === 'match') return 'Match';
  if (game.__kind__ === 'other') return game.other;
  return 'Unknown';
}

function getBookingStateLabel(state: BookingState, t: (key: string) => string): string {
  switch (state) {
    case BookingState.pending: return t('state.pending');
    case BookingState.confirmed: return t('state.confirmed');
    case BookingState.cancelled: return t('state.cancelled');
    case BookingState.completed: return t('state.completed');
    default: return 'Unknown';
  }
}

function getSportKindLabel(sport: SportKind, t: (key: string) => string): string {
  if (sport.__kind__ === 'tennis') return t('sport.tennis');
  if (sport.__kind__ === 'padel') return t('sport.padel');
  if (sport.__kind__ === 'badminton') return t('sport.badminton');
  if (sport.__kind__ === 'squash') return t('sport.squash');
  if (sport.__kind__ === 'tableTennis') return t('sport.tableTennis');
  if (sport.__kind__ === 'other') return sport.other;
  return t('sport.unknown');
}

interface ClickableIdProps {
  label: string;
  fullId: string;
}

function ClickableId({ label, fullId }: ClickableIdProps) {
  const { t } = useLanguage();
  const displayId = fullId.substring(0, 12);
  
  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(fullId);
      toast.success(t('bookingDetails.copiedToClipboard'));
    } catch (error) {
      toast.error(t('common.error'));
    }
  };

  return (
    <div>
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <button
        onClick={handleCopyId}
        className="text-sm font-mono hover:bg-muted/50 rounded px-1 py-0.5 transition-colors flex items-center gap-1 group"
        title={`Click to copy full ${label.toLowerCase()}: ${fullId}`}
      >
        {displayId}
        <Copy className="h-3 w-3 opacity-0 group-hover:opacity-50 transition-opacity" />
      </button>
    </div>
  );
}

interface BookingDetailsDialogProps {
  booking: Booking | null;
  isOpen: boolean;
  onClose: () => void;
  isAdmin: boolean;
  isPastTime: boolean;
  isOwner: boolean;
}

function BookingDetailsDialog({ booking, isOpen, onClose, isAdmin, isPastTime, isOwner }: BookingDetailsDialogProps) {
  const updateBooking = useUpdateBooking();
  const updateBookingState = useUpdateBookingState();
  const deleteBooking = useDeleteBooking();
  const createCheckoutSession = useCreateCheckoutSession();
  const { data: currentTime } = useGetCurrentTime();
  const { data: allUsers = [] } = useGetAllUserProfiles();
  const { data: allFields = [] } = useGetAvailablePlayingFields();
  const { t } = useLanguage();

  const [selectedState, setSelectedState] = useState<BookingState | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (booking) {
      setSelectedState(booking.state);
    }
  }, [booking]);

  const handleMarkAsPaid = async () => {
    if (!booking || !currentTime) return;

    const updatedBooking: Booking = {
      ...booking,
      status_pay: PaymentStatus.paid,
      updated: currentTime,
    };

    try {
      await updateBooking.mutateAsync(updatedBooking);
      toast.success(t('admin.bookingMarkedPaid'));
      onClose();
    } catch (error) {
      toast.error(t('admin.bookingPaymentError'));
    }
  };

  const handleStateChange = async () => {
    if (!booking || !selectedState || selectedState === booking.state) return;

    try {
      await updateBookingState.mutateAsync({
        bookingId: booking.id,
        newState: selectedState,
      });
      toast.success(t('bookingDetails.bookingStateUpdated'));
    } catch (error) {
      toast.error(t('bookingDetails.bookingStateError'));
    }
  };

  const handleDeleteBooking = async () => {
    if (!booking) return;

    try {
      await deleteBooking.mutateAsync(booking.id);
      toast.success(t('bookingDetails.bookingDeleted'));
      setShowDeleteConfirm(false);
      onClose();
    } catch (error) {
      toast.error(t('bookingDetails.bookingDeleteError'));
      setShowDeleteConfirm(false);
    }
  };

  const handlePayNow = async () => {
    if (!booking) return;

    const shoppingItems: ShoppingItem[] = [{
      productName: `Sports Booking - ${booking.field}`,
      productDescription: `${formatDate(booking.time.start)} at ${formatTimeFromBigInt(booking.time.start)}`,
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
      toast.error(t('common.error'));
    }
  };

  if (!booking) return null;

  const userProfile = allUsers.find(user => user.id === booking.user);
  const fieldDetails = allFields.find(field => field.id === booking.field);

  const participantNames = booking.participants
    .map(principalId => {
      const user = allUsers.find(u => u.id === principalId.toString());
      return user ? user.name : principalId.toString();
    })
    .filter(Boolean);

  const canPayNow = isOwner && !isAdmin && booking.status_pay === PaymentStatus.unpaid && booking.state === BookingState.confirmed;
  const canMarkAsPaid = isAdmin && booking.status_pay === PaymentStatus.unpaid && booking.state === BookingState.confirmed;
  const stateChanged = selectedState !== booking.state;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('bookingDetails.title')}</DialogTitle>
            <DialogDescription>
              {isPastTime ? t('bookingDetails.pastBooking') : t('bookingDetails.manageBooking')}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
              <ClickableId label={t('bookingDetails.bookingId')} fullId={booking.id} />
              <ClickableId label={t('bookingDetails.userId')} fullId={booking.user} />
              <ClickableId label={t('bookingDetails.fieldId')} fullId={booking.field} />
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <Label className="font-medium">{t('bookingDetails.bookingInfo')}</Label>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6">
                <div>
                  <Label>{t('bookingDetails.sportKind')}</Label>
                  <p className="text-sm text-muted-foreground">{getSportKindLabel(booking.sport, t)}</p>
                </div>
                <div>
                  <Label>{t('bookingDetails.gameKind')}</Label>
                  <p className="text-sm text-muted-foreground">{getGameKindLabel(booking.game)}</p>
                  {booking.is_pickleball && (
                    <Badge variant="secondary" className="mt-1">
                      {t('bookingDetails.pickleballIndicator')}
                    </Badge>
                  )}
                </div>
                <div>
                  <Label>{t('bookingDetails.bookingState')}</Label>
                  {isAdmin ? (
                    <div className="flex items-center gap-2">
                      <Select
                        value={selectedState || booking.state}
                        onValueChange={(value) => setSelectedState(value as BookingState)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={BookingState.pending}>{t('state.pending')}</SelectItem>
                          <SelectItem value={BookingState.confirmed}>{t('state.confirmed')}</SelectItem>
                          <SelectItem value={BookingState.cancelled}>{t('state.cancelled')}</SelectItem>
                          <SelectItem value={BookingState.completed}>{t('state.completed')}</SelectItem>
                        </SelectContent>
                      </Select>
                      {stateChanged && (
                        <Button
                          size="sm"
                          onClick={handleStateChange}
                          disabled={updateBookingState.isPending}
                        >
                          {updateBookingState.isPending ? t('common.saving') : t('common.save')}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Badge variant={booking.state === BookingState.confirmed ? 'default' : 'outline'}>
                      {getBookingStateLabel(booking.state, t)}
                    </Badge>
                  )}
                </div>
                <div>
                  <Label>{t('bookingDetails.paymentStatus')}</Label>
                  <div className="flex items-center gap-2">
                    <Badge variant={booking.status_pay === PaymentStatus.paid || booking.status_pay === PaymentStatus.cardpaid ? 'default' : 'outline'}>
                      {booking.status_pay === PaymentStatus.unpaid && t('paymentStatus.unpaid')}
                      {booking.status_pay === PaymentStatus.paid && t('paymentStatus.paid')}
                      {booking.status_pay === PaymentStatus.cardpaid && t('paymentStatus.cardpaid')}
                      {booking.status_pay === PaymentStatus.refunded && t('paymentStatus.refunded')}
                    </Badge>
                    {canPayNow && (
                      <Button 
                        size="sm" 
                        onClick={handlePayNow}
                        disabled={createCheckoutSession.isPending}
                      >
                        <CreditCard className="h-4 w-4 mr-2" />
                        {createCheckoutSession.isPending ? t('bookingDetails.processing') : t('bookingDetails.payNow')}
                      </Button>
                    )}
                  </div>
                </div>
                <div>
                  <Label>{t('book.time')}</Label>
                  <p className="text-sm text-muted-foreground">
                    {new Date(Number(booking.time.start) / 1000000).toLocaleString()} - {' '}
                    {new Date(Number(booking.time.end) / 1000000).toLocaleTimeString()}
                  </p>
                </div>
                <div>
                  <Label>{t('bookingDetails.price')}</Label>
                  <p className="text-sm text-muted-foreground">
                    {booking.price.amount} {booking.price.currency}
                  </p>
                </div>
              </div>

              {booking.message && (
                <div className="pl-6">
                  <Label className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    {t('bookingDetails.bookingMessage')}
                  </Label>
                  <div className="mt-1 p-3 bg-muted/50 rounded-lg">
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{booking.message}</p>
                  </div>
                </div>
              )}

              {booking.participants.length > 0 && (
                <div className="pl-6">
                  <Label>{t('bookingDetails.participants')}</Label>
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
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <Label className="font-medium">{t('bookingDetails.userInfo')}</Label>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6">
                  <div>
                    <Label>{t('bookingDetails.name')}</Label>
                    <p className="text-sm text-muted-foreground">{userProfile.name}</p>
                  </div>
                  <div>
                    <Label>{t('bookingDetails.email')}</Label>
                    <p className="text-sm text-muted-foreground">{userProfile.email}</p>
                  </div>
                </div>
              </div>
            )}

            {fieldDetails && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Building className="h-4 w-4 text-muted-foreground" />
                  <Label className="font-medium">{t('bookingDetails.fieldInfo')}</Label>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6">
                  <div>
                    <Label>{t('bookingDetails.name')}</Label>
                    <p className="text-sm text-muted-foreground">{fieldDetails.name}</p>
                  </div>
                  <div>
                    <Label>{t('bookingDetails.location')}</Label>
                    <p className="text-sm text-muted-foreground">{fieldDetails.location}</p>
                  </div>
                </div>
              </div>
            )}

            {isAdmin && (
              <div className="flex gap-2">
                {canMarkAsPaid && (
                  <Button 
                    className="flex-1" 
                    onClick={handleMarkAsPaid}
                    disabled={updateBooking.isPending}
                  >
                    {updateBooking.isPending ? t('bookingDetails.updating') : t('bookingDetails.markAsPaid')}
                  </Button>
                )}
                <Button 
                  variant="destructive"
                  className="flex-1"
                  onClick={() => setShowDeleteConfirm(true)}
                  disabled={deleteBooking.isPending}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t('bookingDetails.deleteBooking')}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('bookingDetails.confirmDelete')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('bookingDetails.confirmDeleteDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteBooking}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteBooking.isPending ? t('common.deleting') : t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function FieldImage({ imagePath, compact = false }: { imagePath?: string; compact?: boolean }) {
  const { data: imageUrl } = useFileUrl(imagePath || '');
  const imageHeight = compact ? 'h-12' : 'h-16';
  
  if (!imagePath || !imageUrl) {
    return (
      <div className={`w-full ${imageHeight} bg-gradient-to-br from-primary/20 to-secondary/20 rounded-lg flex items-center justify-center`}>
        <MapPin className={`${compact ? 'h-4 w-4' : 'h-6 w-6'} text-muted-foreground`} />
      </div>
    );
  }

  return (
    <img 
      src={imageUrl} 
      alt="Playing field" 
      className={`w-full ${imageHeight} object-cover rounded-lg`}
    />
  );
}

interface PlayingFieldCarouselProps {
  fields: PlayingField[];
  selectedFieldId?: string;
  onFieldSelect: (fieldId: string) => void;
  showPrices?: boolean;
}

function PlayingFieldCarousel({ fields, selectedFieldId, onFieldSelect, showPrices = false }: PlayingFieldCarouselProps) {
  const { t } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number>(0);
  const touchEndX = useRef<number>(0);
  const touchStartY = useRef<number>(0);
  const touchEndY = useRef<number>(0);
  const isDragging = useRef<boolean>(false);

  useEffect(() => {
    if (selectedFieldId) {
      const index = fields.findIndex(f => f.id === selectedFieldId);
      if (index !== -1) {
        setCurrentIndex(index);
      }
    }
  }, [selectedFieldId, fields]);

  if (fields.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">{t('book.loadingFields')}</p>
      </div>
    );
  }

  function getSportLabel(sport: SportKind): string {
    if (sport.__kind__ === 'tennis') return 'Tennis';
    if (sport.__kind__ === 'padel') return 'Padel';
    if (sport.__kind__ === 'badminton') return 'Badminton';
    if (sport.__kind__ === 'squash') return 'Squash';
    if (sport.__kind__ === 'tableTennis') return 'Table Tennis';
    if (sport.__kind__ === 'other') return sport.other;
    return 'Unknown';
  }

  const handlePrevious = () => {
    const newIndex = currentIndex > 0 ? currentIndex - 1 : fields.length - 1;
    setCurrentIndex(newIndex);
    onFieldSelect(fields[newIndex].id);
  };

  const handleNext = () => {
    const newIndex = currentIndex < fields.length - 1 ? currentIndex + 1 : 0;
    setCurrentIndex(newIndex);
    onFieldSelect(fields[newIndex].id);
  };

  const handleFieldClick = (index: number) => {
    setCurrentIndex(index);
    onFieldSelect(fields[index].id);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isDragging.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartX.current) return;
    
    touchEndX.current = e.touches[0].clientX;
    touchEndY.current = e.touches[0].clientY;
    
    const deltaX = Math.abs(touchStartX.current - touchEndX.current);
    const deltaY = Math.abs(touchStartY.current - touchEndY.current);
    
    if (deltaX > 10) {
      isDragging.current = true;
    }
    
    if (deltaX > deltaY && deltaX > 10) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!isDragging.current) {
      touchStartX.current = 0;
      touchEndX.current = 0;
      touchStartY.current = 0;
      touchEndY.current = 0;
      return;
    }

    const swipeThreshold = 50;
    const diff = touchStartX.current - touchEndX.current;

    if (Math.abs(diff) > swipeThreshold) {
      e.preventDefault();
      e.stopPropagation();
      
      if (diff > 0) {
        handleNext();
      } else {
        handlePrevious();
      }
    }

    touchStartX.current = 0;
    touchEndX.current = 0;
    touchStartY.current = 0;
    touchEndY.current = 0;
    isDragging.current = false;
  };

  const getVisibleFields = (): Array<{ field: PlayingField; position: 'left' | 'center' | 'right'; index: number }> => {
    const visible: Array<{ field: PlayingField; position: 'left' | 'center' | 'right'; index: number }> = [];
    const prevIndex = currentIndex > 0 ? currentIndex - 1 : fields.length - 1;
    const nextIndex = currentIndex < fields.length - 1 ? currentIndex + 1 : 0;
    
    visible.push({ field: fields[prevIndex], position: 'left', index: prevIndex });
    visible.push({ field: fields[currentIndex], position: 'center', index: currentIndex });
    visible.push({ field: fields[nextIndex], position: 'right', index: nextIndex });
    
    return visible;
  };

  const visibleFields = getVisibleFields();

  return (
    <div className="relative w-full">
      <div 
        ref={containerRef}
        className="relative flex items-center justify-center py-4 md:py-8 select-none overflow-hidden" 
        style={{ maxHeight: '500px', touchAction: 'pan-y' }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative flex items-center justify-center gap-2 md:gap-4 w-full max-w-6xl mx-auto px-2 md:px-4">
          {visibleFields.map(({ field, position, index }) => {
            const isCenter = position === 'center';
            const isLeft = position === 'left';
            const isRight = position === 'right';
            
            return (
              <div
                key={field.id}
                className={`relative transition-all duration-500 ease-in-out ${
                  isCenter 
                    ? 'scale-100 opacity-100 z-30 w-full' 
                    : 'scale-75 opacity-50 z-10 w-full'
                } cursor-pointer flex-shrink-0`}
                style={{
                  minWidth: isCenter ? '350px' : '270px',
                  maxWidth: isCenter ? '450px' : '350px',
                }}
                onClick={() => !isCenter && handleFieldClick(index)}
              >
                {isLeft && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePrevious();
                    }}
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-40 bg-background/95 hover:bg-background shadow-xl w-12 h-12 md:w-14 md:h-14 rounded-full p-0"
                  >
                    <ChevronLeft className="h-6 w-6 md:h-7 md:w-7" />
                  </Button>
                )}
                
                {isRight && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNext();
                    }}
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-40 bg-background/95 hover:bg-background shadow-xl w-12 h-12 md:w-14 md:h-14 rounded-full p-0"
                  >
                    <ChevronRight className="h-6 w-6 md:h-7 md:w-7" />
                  </Button>
                )}
                
                <Card className={`${isCenter ? 'ring-2 ring-primary shadow-xl' : 'shadow-md'} h-full`}>
                  <CardContent className="p-2 md:p-4">
                    <div className="space-y-1.5 md:space-y-3">
                      <div className="relative">
                        <FieldImage imagePath={field.image} compact={!isCenter} />
                        {isCenter && (
                          <div className="absolute top-2 right-2 bg-primary text-primary-foreground rounded-full p-1.5">
                            <Check className="h-4 w-4 md:h-5 md:w-5" />
                          </div>
                        )}
                      </div>
                      
                      <div className="space-y-1 md:space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className={`${isCenter ? 'text-sm md:text-base' : 'text-xs md:text-sm'} font-medium truncate`}>
                            {field.name}
                          </h3>
                          <Badge variant="secondary" className="text-xs shrink-0">
                            {getSportLabel(field.sport)}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{field.location}</span>
                        </div>
                        
                        {showPrices && isCenter && (
                          <div className="space-y-1 text-xs">
                            <div className="flex justify-between">
                              <span>Match:</span>
                              <span className="font-medium">
                                {field.default_match_price.amount} {field.default_match_price.currency}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Training:</span>
                              <span className="font-medium">
                                {field.default_training_price.amount} {field.default_training_price.currency}
                              </span>
                            </div>
                          </div>
                        )}
                        
                        <Badge 
                          variant={field.available ? "default" : "outline"} 
                          className="w-full justify-center text-xs"
                        >
                          {field.available ? t('book.available') : t('book.unavailable')}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-center gap-4 mt-3 md:mt-6">
        <Button
          variant="outline"
          size="lg"
          onClick={handlePrevious}
          className="bg-green-600 hover:bg-green-700 text-white border-green-700 shadow-lg w-16 h-16 rounded-full p-0"
        >
          <ChevronLeft className="h-8 w-8" />
        </Button>
        <Button
          variant="outline"
          size="lg"
          onClick={handleNext}
          className="bg-green-600 hover:bg-green-700 text-white border-green-700 shadow-lg w-16 h-16 rounded-full p-0"
        >
          <ChevronRight className="h-8 w-8" />
        </Button>
      </div>

      <div className="flex justify-center gap-2 mt-2 md:mt-4">
        {fields.map((_, index) => (
          <button
            key={index}
            onClick={() => handleFieldClick(index)}
            className={`h-2 rounded-full transition-all ${
              index === currentIndex 
                ? 'w-8 bg-primary' 
                : 'w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50'
            }`}
            aria-label={`Go to field ${index + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

export function BookTimePage() {
  const { data: fields = [], isLoading: fieldsLoading } = useGetAvailablePlayingFields();
  const { data: timeSlots = [] } = useGetTimeSlots();
  const { data: bookings = [] } = useGetBookings();
  const { data: currentTime } = useGetCurrentTime();
  const { data: isAdmin = false } = useIsCallerAdmin();
  const { data: allUsers = [] } = useGetAllUserProfiles();
  const { identity } = useInternetIdentity();
  const { t } = useLanguage();

  const [selectedField, setSelectedField] = useState<string>('');
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [isBookingDialogOpen, setIsBookingDialogOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [isBookingDetailsOpen, setIsBookingDetailsOpen] = useState(false);
  
  const [showAllWeekdays, setShowAllWeekdays] = useState<boolean>(() => {
    const stored = localStorage.getItem('bookTimePage_showAllWeekdays');
    return stored === 'true';
  });

  // Automatically select the first field when fields are loaded
  useEffect(() => {
    if (fields.length > 0 && !selectedField) {
      setSelectedField(fields[0].id);
    }
  }, [fields, selectedField]);

  useEffect(() => {
    localStorage.setItem('bookTimePage_showAllWeekdays', String(showAllWeekdays));
  }, [showAllWeekdays]);

  const isAuthenticated = !!identity && !identity.getPrincipal().isAnonymous();
  const currentUserPrincipal = identity?.getPrincipal().toString();

  const weekStart = useMemo(() => getWeekStart(currentWeek), [currentWeek]);
  const weekNumber = useMemo(() => getWeekNumber(currentWeek), [currentWeek]);

  const weekDays = useMemo((): Date[] => {
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + i);
      days.push(day);
    }
    return days;
  }, [weekStart]);

  const selectedFieldData = fields.find(f => f.id === selectedField);

  const timeSlotHours = useMemo((): number[] => {
    if (!selectedFieldData) {
      return [];
    }
    return generateTimeSlotHours(
      selectedFieldData.earliest_possible_booking_start_time,
      selectedFieldData.latest_possible_booking_start_time
    );
  }, [selectedFieldData]);

  const bookingLookup = useMemo(() => {
    const lookup = new Map<string, Booking>();
    bookings.forEach(booking => {
      lookup.set(booking.id, booking);
    });
    return lookup;
  }, [bookings]);

  const weekTimeSlots = useMemo(() => {
    if (!selectedField) return [];
    
    const weekEndTime = new Date(weekStart);
    weekEndTime.setDate(weekStart.getDate() + 7);
    
    return timeSlots.filter(slot => {
      const slotStart = new Date(Number(slot.range.start) / 1000000);
      return slot.field === selectedField && 
             slotStart >= weekStart && 
             slotStart < weekEndTime;
    });
  }, [timeSlots, selectedField, weekStart]);

  const allSlotsByDay = useMemo(() => {
    const grouped: { [key: string]: { date: Date; slots: TimeSlot[]; availableCount: number } } = {};
    
    weekDays.forEach(day => {
      const dayKey = day.toDateString();
      const daySlots = weekTimeSlots.filter(slot => {
        const slotStart = new Date(Number(slot.range.start) / 1000000);
        return slotStart.toDateString() === dayKey;
      });
      
      const now = currentTime ? new Date(Number(currentTime) / 1000000) : new Date();
      const availableSlots = daySlots.filter(slot => {
        const slotStart = new Date(Number(slot.range.start) / 1000000);
        const isFutureSlot = slotStart >= now;
        return slot.available && !slot.booking_id && isFutureSlot;
      });
      
      grouped[dayKey] = {
        date: day,
        slots: daySlots,
        availableCount: availableSlots.length
      };
    });
    
    return grouped;
  }, [weekDays, weekTimeSlots, currentTime]);

  const displayedSlotsByDay = useMemo(() => {
    if (showAllWeekdays) {
      return allSlotsByDay;
    } else {
      return Object.fromEntries(
        Object.entries(allSlotsByDay).filter(([_, dayData]) => dayData.availableCount > 0)
      );
    }
  }, [allSlotsByDay, showAllWeekdays]);

  const defaultExpandedItems = useMemo(() => {
    return Object.entries(displayedSlotsByDay)
      .filter(([_, dayData]) => dayData.availableCount > 0)
      .map(([dayKey]) => dayKey);
  }, [displayedSlotsByDay]);

  const handlePreviousWeek = () => {
    const prevWeek = new Date(currentWeek);
    prevWeek.setDate(currentWeek.getDate() - 7);
    setCurrentWeek(prevWeek);
  };

  const handleNextWeek = () => {
    const nextWeek = new Date(currentWeek);
    nextWeek.setDate(currentWeek.getDate() + 7);
    setCurrentWeek(nextWeek);
  };

  const handleResetToCurrentWeek = () => {
    setCurrentWeek(new Date());
  };

  const handleFieldClick = (fieldId: string) => {
    setSelectedField(fieldId);
  };

  const handleSlotClick = (day: Date, hour: number) => {
    if (!selectedField || !currentTime) return;

    const slotStart = new Date(day);
    slotStart.setHours(hour, 0, 0, 0);
    
    const now = new Date(Number(currentTime) / 1000000);
    if (slotStart < now) return;

    const slot = weekTimeSlots.find(slot => {
      const slotStartTime = new Date(Number(slot.range.start) / 1000000);
      return slotStartTime.getTime() === slotStart.getTime();
    });

    if (slot?.booking_id) {
      const booking = bookingLookup.get(slot.booking_id);
      if (booking) {
        const isOwner = currentUserPrincipal === booking.user;
        
        if (isAdmin || isOwner) {
          setSelectedBooking(booking);
          setIsBookingDetailsOpen(true);
        }
      }
      return;
    }

    if (slot && slot.available) {
      setSelectedSlot(slot);
      setIsBookingDialogOpen(true);
    }
  };

  const handleMobileSlotClick = (slot: TimeSlot) => {
    if (!currentTime) return;

    const slotStart = new Date(Number(slot.range.start) / 1000000);
    const now = new Date(Number(currentTime) / 1000000);
    
    if (slotStart < now) return;

    if (slot.booking_id) {
      const booking = bookingLookup.get(slot.booking_id);
      if (booking) {
        const isOwner = currentUserPrincipal === booking.user;
        
        if (isAdmin || isOwner) {
          setSelectedBooking(booking);
          setIsBookingDetailsOpen(true);
        }
      }
      return;
    }

    if (slot.available) {
      setSelectedSlot(slot);
      setIsBookingDialogOpen(true);
    }
  };

  const getInstructorColor = (booking: Booking): string | null => {
    if (booking.game.__kind__ !== 'training') return null;
    
    for (const participantPrincipal of booking.participants) {
      const user = allUsers.find(u => u.id === participantPrincipal.toString());
      if (user && user.isinstructor && user.profile_color) {
        return user.profile_color;
      }
    }
    
    return null;
  };

  const getSlotState = (day: Date, hour: number) => {
    if (!selectedField || !currentTime) return 'unavailable';

    const slotStart = new Date(day);
    slotStart.setHours(hour, 0, 0, 0);
    
    const now = new Date(Number(currentTime) / 1000000);
    const isPastTime = slotStart < now;

    if (isPastTime) return 'past';

    const slot = weekTimeSlots.find(slot => {
      const slotStartTime = new Date(Number(slot.range.start) / 1000000);
      return slotStartTime.getTime() === slotStart.getTime();
    });

    if (!slot) return 'unavailable';

    if (slot.booking_id) {
      const booking = bookingLookup.get(slot.booking_id);
      if (booking) {
        const isOwner = currentUserPrincipal === booking.user;
        if (isAdmin) {
          return 'booked-admin';
        } else if (isOwner) {
          return 'booked-owner';
        } else {
          return 'booked-other';
        }
      }
      return 'booked-other';
    }

    if (!slot.available) {
      return isAdmin ? 'unavailable-admin' : 'unavailable';
    }

    return 'available';
  };

  const getMobileSlotState = (slot: TimeSlot) => {
    if (!currentTime) return 'unavailable';

    const slotStart = new Date(Number(slot.range.start) / 1000000);
    const now = new Date(Number(currentTime) / 1000000);
    const isPastTime = slotStart < now;

    if (isPastTime) return 'past';

    if (slot.booking_id) {
      const booking = bookingLookup.get(slot.booking_id);
      if (booking) {
        const isOwner = currentUserPrincipal === booking.user;
        if (isAdmin) {
          return 'booked-admin';
        } else if (isOwner) {
          return 'booked-owner';
        } else {
          return 'booked-other';
        }
      }
      return 'booked-other';
    }

    if (!slot.available) {
      return isAdmin ? 'unavailable-admin' : 'unavailable';
    }

    return 'available';
  };

  const getSlotColor = (state: string) => {
    switch (state) {
      case 'available': 
        return 'bg-green-100 hover:bg-green-200 border-green-300 text-green-800 cursor-pointer';
      
      case 'booked-admin': 
        return 'bg-blue-100 hover:bg-blue-200 border-blue-300 text-blue-800 cursor-pointer';
      
      case 'booked-owner': 
        return 'bg-green-700 hover:bg-green-800 border-green-800 text-green-100 cursor-pointer';
      
      case 'booked-other': 
        return 'bg-red-800 border-red-900 text-red-100 cursor-not-allowed';
      
      case 'unavailable-admin':
        return 'bg-red-100 hover:bg-red-200 border-red-300 text-red-800 cursor-not-allowed';
      
      case 'past': 
        return 'bg-gray-100 border-gray-300 text-gray-500 cursor-not-allowed';
      
      default: 
        return 'bg-red-100 border-red-300 text-red-800 cursor-not-allowed';
    }
  };

  const getMobileSlotColor = (state: string) => {
    switch (state) {
      case 'available': 
        return 'bg-green-50 hover:bg-green-100 border-green-200 text-green-800';
      
      case 'booked-admin': 
        return 'bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-800';
      
      case 'booked-owner': 
        return 'bg-green-700 hover:bg-green-800 border-green-800 text-green-100';
      
      case 'booked-other': 
        return 'bg-red-800 border-red-900 text-red-100 cursor-not-allowed';
      
      case 'unavailable-admin':
        return 'bg-red-50 border-red-200 text-red-800 cursor-not-allowed';
      
      case 'past': 
        return 'bg-gray-100 border-gray-300 text-gray-500 cursor-not-allowed';
      
      default: 
        return 'bg-red-50 border-red-200 text-red-800 cursor-not-allowed';
    }
  };

  const getSlotText = (state: string, day: Date, hour: number) => {
    const timeText = formatTime(new Date(2024, 0, 1, hour, 0));
    
    if (state === 'booked-other') {
      return t('book.bookedByOther');
    }
    
    if (state === 'booked-admin' || state === 'booked-owner') {
      return t('book.booked');
    }
    
    return timeText;
  };

  if (fieldsLoading) {
    return (
      <div className="container mx-auto px-1 md:px-4 py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">{t('book.loadingFields')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-1 md:px-4 py-4 md:py-8 space-y-4 md:space-y-8">
      <div className="text-center space-y-2 md:space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">{t('book.title')}</h1>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          {t('book.subtitle')}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            {t('book.selectField')}
          </CardTitle>
          <CardDescription>{t('book.chooseField')}</CardDescription>
        </CardHeader>
        <CardContent>
          <PlayingFieldCarousel
            fields={fields}
            selectedFieldId={selectedField}
            onFieldSelect={handleFieldClick}
            showPrices={true}
          />
        </CardContent>
      </Card>

      {selectedField && selectedFieldData && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  {t('book.selectTimeSlot')}
                </CardTitle>
                <CardDescription>
                  {t('book.chooseTime')} {selectedFieldData.name}
                </CardDescription>
              </div>
              <div className="md:hidden flex items-center gap-2">
                <Label htmlFor="show-all-toggle" className="text-sm cursor-pointer">
                  {t('book.showAll')}
                </Label>
                <Switch
                  id="show-all-toggle"
                  checked={showAllWeekdays}
                  onCheckedChange={setShowAllWeekdays}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 md:space-y-4">
            <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <Info className="h-5 w-5 text-blue-600 flex-shrink-0" />
              <div className="text-sm">
                <span className="font-medium text-blue-900">{t('fieldTimeRange.bookingHours')}: </span>
                <span className="text-blue-700">
                  {selectedFieldData.earliest_possible_booking_start_time} - {selectedFieldData.latest_possible_booking_start_time}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 border rounded-lg">
              <Button variant="outline" size="sm" onClick={handlePreviousWeek}>
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden min-[500px]:inline ml-2">{t('book.previous')}</span>
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={handleResetToCurrentWeek} className="text-center">
                  <div>
                    <div className="font-medium">
                      {weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - {' '}
                      {new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </div>
                    <div className="text-sm text-muted-foreground">{t('book.week')} {weekNumber}</div>
                  </div>
                </Button>
              </div>
              <Button variant="outline" size="sm" onClick={handleNextWeek}>
                <span className="hidden min-[500px]:inline mr-2">{t('book.next')}</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="hidden md:block border rounded-lg overflow-hidden">
              <div className="grid grid-cols-8 bg-muted">
                <div className="p-3 font-medium border-r">{t('book.time')}</div>
                {weekDays.map((day, index) => (
                  <div key={index} className="p-3 font-medium text-center border-r last:border-r-0">
                    <div>{day.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                    <div className="text-sm text-muted-foreground">
                      {day.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' })}
                    </div>
                  </div>
                ))}
              </div>
              
              {timeSlotHours.map((hour) => (
                <div key={hour} className="grid grid-cols-8 border-t">
                  <div className="p-3 font-medium border-r bg-muted/50">
                    {formatTime(new Date(2024, 0, 1, hour, 0))}
                  </div>
                  {weekDays.map((day, dayIndex) => {
                    const state = getSlotState(day, hour);
                    const colorClass = getSlotColor(state);
                    const slotText = getSlotText(state, day, hour);
                    const isClickable = state === 'available' || state === 'booked-admin' || state === 'booked-owner';
                    
                    const slotStart = new Date(day);
                    slotStart.setHours(hour, 0, 0, 0);
                    const slot = weekTimeSlots.find(s => {
                      const slotStartTime = new Date(Number(s.range.start) / 1000000);
                      return slotStartTime.getTime() === slotStart.getTime();
                    });
                    
                    let instructorColor: string | null = null;
                    if (slot?.booking_id) {
                      const booking = bookingLookup.get(slot.booking_id);
                      if (booking) {
                        instructorColor = getInstructorColor(booking);
                      }
                    }
                    
                    return (
                      <button
                        key={dayIndex}
                        className={`p-3 text-sm border-r last:border-r-0 transition-colors relative ${colorClass}`}
                        onClick={() => handleSlotClick(day, hour)}
                        disabled={!isClickable}
                      >
                        {instructorColor && (
                          <div 
                            className="absolute left-1 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white shadow-sm"
                            style={{ backgroundColor: instructorColor }}
                          />
                        )}
                        {slotText}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="md:hidden">
              <Accordion 
                type="multiple" 
                defaultValue={defaultExpandedItems}
                className="space-y-2"
              >
                {Object.entries(displayedSlotsByDay).map(([dayKey, dayData]) => {
                  const isToday = dayData.date.toDateString() === new Date().toDateString();
                  
                  return (
                    <AccordionItem key={dayKey} value={dayKey} className="border rounded-lg">
                      <AccordionTrigger className="px-4 py-3 hover:no-underline">
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-3">
                            <div className="text-left">
                              <div className="font-medium flex items-center gap-2">
                                {dayData.date.toLocaleDateString('en-US', { weekday: 'long' })}
                                {isToday && (
                                  <Badge variant="secondary" className="text-xs">{t('book.today')}</Badge>
                                )}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {dayData.date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge 
                              variant={dayData.availableCount > 0 ? "default" : "secondary"}
                              className="text-xs"
                            >
                              ({dayData.availableCount}) {t('book.available')}
                            </Badge>
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        {dayData.slots.length > 0 ? (
                          <div className="grid grid-cols-2 gap-2">
                            {dayData.slots.map((slot) => {
                              const slotStart = new Date(Number(slot.range.start) / 1000000);
                              const slotEnd = new Date(Number(slot.range.end) / 1000000);
                              const slotState = getMobileSlotState(slot);
                              const colorClass = getMobileSlotColor(slotState);
                              const isClickable = slotState === 'available' || slotState === 'booked-admin' || slotState === 'booked-owner';
                              
                              let instructorColor: string | null = null;
                              if (slot.booking_id) {
                                const booking = bookingLookup.get(slot.booking_id);
                                if (booking) {
                                  instructorColor = getInstructorColor(booking);
                                }
                              }
                              
                              return (
                                <Button
                                  key={slot.id}
                                  variant="outline"
                                  className={`h-auto p-3 relative ${colorClass}`}
                                  onClick={() => handleMobileSlotClick(slot)}
                                  disabled={!isClickable}
                                >
                                  {instructorColor && (
                                    <div 
                                      className="absolute left-1 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white shadow-sm"
                                      style={{ backgroundColor: instructorColor }}
                                    />
                                  )}
                                  <div className="text-center">
                                    <div className="font-medium">
                                      {formatTime(slotStart)}
                                    </div>
                                    <div className="text-xs opacity-75">
                                      {formatTime(slotEnd)}
                                    </div>
                                    {slotState === 'booked-other' && (
                                      <div className="text-xs mt-1">{t('book.booked')}</div>
                                    )}
                                    {slotState === 'booked-admin' && (
                                      <div className="text-xs mt-1">{t('book.booked')}</div>
                                    )}
                                    {slotState === 'booked-owner' && (
                                      <div className="text-xs mt-1">{t('book.yourBooking')}</div>
                                    )}
                                    {slotState === 'past' && (
                                      <div className="text-xs mt-1">{t('book.past')}</div>
                                    )}
                                    {(slotState === 'unavailable' || slotState === 'unavailable-admin') && (
                                      <div className="text-xs mt-1">{t('book.unavailable')}</div>
                                    )}
                                  </div>
                                </Button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-center py-6 text-muted-foreground">
                            <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p>{t('book.noTimeSlots')}</p>
                          </div>
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </div>

            <div className="hidden md:flex items-center justify-center gap-6 text-sm flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-100 border border-green-300 rounded"></div>
                <span>{t('book.available')}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-100 border border-blue-300 rounded"></div>
                <span>{t('book.bookedAdmin')}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-700 border border-green-800 rounded"></div>
                <span>{t('book.yourBooking')}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-red-800 border border-red-900 rounded"></div>
                <span>{t('book.bookedByOther')}</span>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-red-100 border border-red-300 rounded"></div>
                  <span>{t('book.unavailable')}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gray-100 border border-gray-300 rounded"></div>
                <span>{t('book.pastTime')}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <BookingDialog
        timeSlot={selectedSlot}
        field={selectedFieldData}
        isOpen={isBookingDialogOpen}
        onClose={() => {
          setIsBookingDialogOpen(false);
          setSelectedSlot(null);
        }}
      />

      <BookingDetailsDialog
        booking={selectedBooking}
        isOpen={isBookingDetailsOpen}
        onClose={() => {
          setIsBookingDetailsOpen(false);
          setSelectedBooking(null);
        }}
        isAdmin={isAdmin}
        isPastTime={selectedBooking ? new Date(Number(selectedBooking.time.start) / 1000000) < new Date(Number(currentTime || BigInt(0)) / 1000000) : false}
        isOwner={selectedBooking ? currentUserPrincipal === selectedBooking.user : false}
      />
    </div>
  );
}
