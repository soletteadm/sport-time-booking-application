import { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Edit, MapPin, Clock, ChevronLeft, ChevronRight, RotateCcw, Save, X, User, Building, Copy, MessageSquare, Info } from 'lucide-react';
import { useGetPlayingFields, useGetTimeSlots, useCreatePlayingField, useUpdatePlayingField, useCreateTimeSlot, useGetCurrentTime, useUpdateTimeSlot, useGetBookings, useBulkUpdateTimeSlots, useUpdateBooking, useGetAllUserProfiles, useUpdateBookingState, useDeleteTimeSlot } from '../../hooks/useQueries';
import { useFileUpload } from '../../blob-storage/FileStorage';
import { PlayingFieldGrid } from '../PlayingFieldGrid';
import { toast } from 'sonner';
import { PaymentStatus, BookingState } from '../../backend';
import { Principal } from '@dfinity/principal';
import type { PlayingField, TimeSlot, SportKind, Money, Booking, UserProfile, GameKind } from '../../backend';
import { useLanguage } from '../../contexts/LanguageContext';
import { getWeekStart, getWeekNumber, formatTime, parseTimeString, generateTimeSlotHours } from '../../lib/dateUtils';
import { OverviewTab } from './OverviewTab';

const SPORTS = [
  { value: 'tennis', labelKey: 'sport.tennis' },
  { value: 'padel', labelKey: 'sport.padel' },
  { value: 'badminton', labelKey: 'sport.badminton' },
  { value: 'squash', labelKey: 'sport.squash' },
  { value: 'tableTennis', labelKey: 'sport.tableTennis' },
];

const BOOKING_STATES = [
  { value: BookingState.pending, labelKey: 'state.pending' },
  { value: BookingState.confirmed, labelKey: 'state.confirmed' },
  { value: BookingState.cancelled, labelKey: 'state.cancelled' },
  { value: BookingState.completed, labelKey: 'state.completed' },
];

function createSportKind(sport: string): SportKind {
  switch (sport) {
    case 'tennis': return { __kind__: 'tennis', tennis: null };
    case 'padel': return { __kind__: 'padel', padel: null };
    case 'badminton': return { __kind__: 'badminton', badminton: null };
    case 'squash': return { __kind__: 'squash', squash: null };
    case 'tableTennis': return { __kind__: 'tableTennis', tableTennis: null };
    default: return { __kind__: 'other', other: sport };
  }
}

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

function getSportValue(sport: SportKind): string {
  if (sport.__kind__ === 'tennis') return 'tennis';
  if (sport.__kind__ === 'padel') return 'padel';
  if (sport.__kind__ === 'badminton') return 'badminton';
  if (sport.__kind__ === 'squash') return 'squash';
  if (sport.__kind__ === 'tableTennis') return 'tableTennis';
  if (sport.__kind__ === 'other') return 'other';
  return 'other';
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
      toast.success(t('timeBooking.idCopied'));
    } catch (error) {
      toast.error(t('timeBooking.idCopyError'));
    }
  };

  return (
    <div>
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <button
        onClick={handleCopyId}
        className="text-sm font-mono hover:bg-muted/50 rounded px-1 py-0.5 transition-colors flex items-center gap-1 group"
        title={`${t('timeBooking.clickToCopy')} ${label.toLowerCase()}: ${fullId}`}
      >
        {displayId}
        <Copy className="h-3 w-3 opacity-0 group-hover:opacity-50 transition-opacity" />
      </button>
    </div>
  );
}

interface BookingDialogProps {
  booking: Booking | null;
  isOpen: boolean;
  onClose: () => void;
  isPastTime: boolean;
}

function BookingDialog({ booking, isOpen, onClose, isPastTime }: BookingDialogProps) {
  const { t } = useLanguage();
  const updateBooking = useUpdateBooking();
  const updateBookingState = useUpdateBookingState();
  const { data: currentTime } = useGetCurrentTime();
  const { data: allUsers = [] } = useGetAllUserProfiles();
  const { data: allFields = [] } = useGetPlayingFields();
  
  const [selectedState, setSelectedState] = useState<BookingState | null>(null);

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
      toast.success(t('timeBooking.bookingMarkedPaid'));
      onClose();
    } catch (error) {
      toast.error(t('timeBooking.bookingPaymentError'));
    }
  };

  const handleUpdateBookingState = async () => {
    if (!booking || !selectedState) return;

    try {
      await updateBookingState.mutateAsync({
        bookingId: booking.id,
        newState: selectedState,
      });
      toast.success(t('timeBooking.bookingStateUpdated'));
      onClose();
    } catch (error) {
      toast.error(t('timeBooking.bookingStateError'));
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

  const hasStateChanged = selectedState !== booking.state;
  const canMarkAsPaid = booking.status_pay === PaymentStatus.unpaid && booking.state === BookingState.confirmed;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('bookingDetails.title')}</DialogTitle>
          <DialogDescription>
            {isPastTime ? t('timeBooking.pastBookingLimited') : t('timeBooking.manageThisBooking')}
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
                <p className="text-sm text-muted-foreground">{t(getSportLabelKey(booking.sport))}</p>
              </div>
              <div>
                <Label>{t('bookingDetails.gameKind')}</Label>
                <p className="text-sm text-muted-foreground">{t(getGameKindLabelKey(booking.game))}</p>
              </div>
              <div>
                <Label>{t('bookingDetails.bookingState')}</Label>
                <div className="space-y-2">
                  <Select 
                    value={selectedState || booking.state} 
                    onValueChange={(value) => setSelectedState(value as BookingState)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BOOKING_STATES.map((state) => (
                        <SelectItem key={state.value} value={state.value}>
                          {t(state.labelKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {hasStateChanged && (
                    <Button 
                      size="sm" 
                      onClick={handleUpdateBookingState}
                      disabled={updateBookingState.isPending}
                      className="w-full"
                    >
                      {updateBookingState.isPending ? t('common.updating') : t('bookingDetails.saveStateChange')}
                    </Button>
                  )}
                </div>
              </div>
              <div>
                <Label>{t('bookingDetails.paymentStatus')}</Label>
                <Badge variant={booking.status_pay === PaymentStatus.paid || booking.status_pay === PaymentStatus.cardpaid ? 'default' : 'outline'}>
                  {booking.status_pay === PaymentStatus.unpaid && t('paymentStatus.unpaid')}
                  {booking.status_pay === PaymentStatus.paid && t('paymentStatus.paid')}
                  {booking.status_pay === PaymentStatus.cardpaid && t('paymentStatus.cardpaid')}
                  {booking.status_pay === PaymentStatus.refunded && t('paymentStatus.refunded')}
                </Badge>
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
                <div>
                  <Label>{t('bookingDetails.phone')}</Label>
                  <p className="text-sm text-muted-foreground">{t('bookingDetails.notAvailable')}</p>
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
                  <Label>{t('bookingDetails.code')}</Label>
                  <p className="text-sm text-muted-foreground">{fieldDetails.id}</p>
                </div>
                <div>
                  <Label>{t('bookingDetails.location')}</Label>
                  <p className="text-sm text-muted-foreground">{fieldDetails.location}</p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {canMarkAsPaid && (
              <Button 
                className="w-full" 
                onClick={handleMarkAsPaid}
                disabled={updateBooking.isPending}
              >
                {updateBooking.isPending ? t('common.updating') : t('bookingDetails.markAsPaid')}
              </Button>
            )}
            {!isPastTime && booking.status_pay === PaymentStatus.paid && (
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1">
                  {t('bookingDetails.editBooking')}
                </Button>
                <Button variant="destructive" className="flex-1">
                  {t('bookingDetails.cancelBooking')}
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface EditFieldDialogProps {
  field: PlayingField | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (field: PlayingField) => void;
}

function EditFieldDialog({ field, isOpen, onClose, onSave }: EditFieldDialogProps) {
  const { t } = useLanguage();
  const [editedField, setEditedField] = useState<PlayingField | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { uploadFile } = useFileUpload();
  const { data: currentTime } = useGetCurrentTime();

  useEffect(() => {
    if (field && isOpen) {
      setEditedField({ ...field });
      setSelectedImage(null);
    }
  }, [field, isOpen]);

  const handleSave = async () => {
    if (!editedField || !currentTime) return;

    setIsLoading(true);
    let imagePath = editedField.image;
    
    if (selectedImage) {
      try {
        const uploadResult = await uploadFile(
          `fields/${Date.now()}_${selectedImage.name}`,
          selectedImage
        );
        imagePath = uploadResult.path;
      } catch (error) {
        toast.error(t('admin.imageUploadError'));
        setIsLoading(false);
        return;
      }
    }

    const updatedField: PlayingField = {
      ...editedField,
      image: imagePath,
      updated: currentTime,
    };

    try {
      await onSave(updatedField);
      toast.success(t('admin.fieldUpdated'));
      onClose();
    } catch (error) {
      toast.error(t('admin.fieldUpdateError'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setEditedField(null);
    setSelectedImage(null);
    onClose();
  };

  if (!field || !editedField) return null;

  const isTennis = getSportValue(editedField.sport) === 'tennis';

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('admin.editPlayingField')}</DialogTitle>
          <DialogDescription>
            {t('admin.updateDetails')} {field.name}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <Label htmlFor="editName">{t('admin.fieldName')}</Label>
            <Input
              id="editName"
              value={editedField.name}
              onChange={(e) => setEditedField({ ...editedField, name: e.target.value })}
              placeholder={t('admin.enterFieldName')}
            />
          </div>
          
          <div>
            <Label htmlFor="editSport">{t('admin.sport')}</Label>
            <Select 
              value={getSportValue(editedField.sport)} 
              onValueChange={(value) => setEditedField({ ...editedField, sport: createSportKind(value) })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SPORTS.map((sport) => (
                  <SelectItem key={sport.value} value={sport.value}>
                    {t(sport.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isTennis && (
            <div className="flex items-center space-x-2">
              <Checkbox
                id="editPickleball"
                checked={editedField.supports_pickleball}
                onCheckedChange={(checked) => 
                  setEditedField({ ...editedField, supports_pickleball: checked === true })
                }
              />
              <Label htmlFor="editPickleball" className="cursor-pointer">
                {t('admin.pickleball')}
              </Label>
            </div>
          )}
          
          <div>
            <Label htmlFor="editLocation">{t('bookingDetails.location')}</Label>
            <Input
              id="editLocation"
              value={editedField.location}
              onChange={(e) => setEditedField({ ...editedField, location: e.target.value })}
              placeholder={t('admin.enterLocation')}
            />
          </div>
          
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="editMatchPrice">{t('admin.matchPrice')}</Label>
              <Input
                id="editMatchPrice"
                type="number"
                step="0.01"
                min="0"
                value={editedField.default_match_price.amount}
                onChange={(e) => setEditedField({ 
                  ...editedField, 
                  default_match_price: { 
                    ...editedField.default_match_price, 
                    amount: parseFloat(e.target.value) || 0 
                  } 
                })}
              />
            </div>
            <div>
              <Label htmlFor="editTrainingPrice">{t('admin.trainingPrice')}</Label>
              <Input
                id="editTrainingPrice"
                type="number"
                step="0.01"
                min="0"
                value={editedField.default_training_price.amount}
                onChange={(e) => setEditedField({ 
                  ...editedField, 
                  default_training_price: { 
                    ...editedField.default_training_price, 
                    amount: parseFloat(e.target.value) || 0 
                  } 
                })}
              />
            </div>
          </div>
          
          <div>
            <Label htmlFor="editCurrency">{t('admin.currency')}</Label>
            <Select 
              value={editedField.default_match_price.currency} 
              onValueChange={(value) => setEditedField({ 
                ...editedField, 
                default_match_price: { ...editedField.default_match_price, currency: value },
                default_training_price: { ...editedField.default_training_price, currency: value }
              })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="USD">USD</SelectItem>
                <SelectItem value="EUR">EUR</SelectItem>
                <SelectItem value="GBP">GBP</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="editEarliestTime">{t('admin.earliestBookingTime')}</Label>
              <Input
                id="editEarliestTime"
                type="time"
                value={editedField.earliest_possible_booking_start_time}
                onChange={(e) => setEditedField({ 
                  ...editedField, 
                  earliest_possible_booking_start_time: e.target.value 
                })}
              />
            </div>
            <div>
              <Label htmlFor="editLatestTime">{t('admin.latestBookingTime')}</Label>
              <Input
                id="editLatestTime"
                type="time"
                value={editedField.latest_possible_booking_start_time}
                onChange={(e) => setEditedField({ 
                  ...editedField, 
                  latest_possible_booking_start_time: e.target.value 
                })}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t('admin.bookingTimeRangeHelp')}</p>
          
          <div>
            <Label htmlFor="editImage">{t('admin.fieldImage')}</Label>
            <Input
              id="editImage"
              type="file"
              accept="image/*"
              onChange={(e) => setSelectedImage(e.target.files?.[0] || null)}
            />
            {selectedImage && (
              <p className="text-sm text-muted-foreground mt-1">
                {t('admin.newImageSelected')}: {selectedImage.name}
              </p>
            )}
            {editedField.image && !selectedImage && (
              <p className="text-sm text-muted-foreground mt-1">
                {t('admin.currentImageKept')}
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            <X className="h-4 w-4 mr-2" />
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSave} disabled={isLoading || !editedField.name.trim()}>
            <Save className="h-4 w-4 mr-2" />
            {isLoading ? t('common.saving') : t('admin.saveChanges')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TimeBookingTab() {
  const { t } = useLanguage();
  const { data: fields = [] } = useGetPlayingFields();
  const { data: timeSlots = [] } = useGetTimeSlots();
  const { data: bookings = [] } = useGetBookings();
  const { data: currentTime } = useGetCurrentTime();
  const { data: allUsers = [] } = useGetAllUserProfiles();
  const createField = useCreatePlayingField();
  const updateField = useUpdatePlayingField();
  const createTimeSlot = useCreateTimeSlot();
  const updateTimeSlot = useUpdateTimeSlot();
  const deleteTimeSlot = useDeleteTimeSlot();
  const bulkUpdateTimeSlots = useBulkUpdateTimeSlots();
  const { uploadFile } = useFileUpload();

  const [newField, setNewField] = useState({
    name: '',
    sport: '',
    location: '',
    matchPrice: 0,
    trainingPrice: 0,
    currency: 'USD',
    earliestBookingTime: '06:00',
    latestBookingTime: '22:00',
    supportsPickleball: false,
  });
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [editingField, setEditingField] = useState<PlayingField | null>(null);

  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [selectedField, setSelectedField] = useState<string>('');
  
  const [addedMatchDiscount, setAddedMatchDiscount] = useState<number>(0);
  const [addedTrainingDiscount, setAddedTrainingDiscount] = useState<number>(0);
  const [addedFee, setAddedFee] = useState<number>(0);

  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [isBookingDialogOpen, setIsBookingDialogOpen] = useState(false);

  const [optimisticSlots, setOptimisticSlots] = useState<Map<string, TimeSlot>>(new Map());
  const [pendingOperations, setPendingOperations] = useState<Set<string>>(new Set());

  const [bookedSlotWarningOpen, setBookedSlotWarningOpen] = useState(false);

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

  const mergedTimeSlots = useMemo(() => {
    const merged = [...timeSlots];
    
    optimisticSlots.forEach((optimisticSlot, slotKey) => {
      const existingIndex = merged.findIndex(slot => slot.id === optimisticSlot.id);
      if (existingIndex >= 0) {
        merged[existingIndex] = optimisticSlot;
      } else {
        merged.push(optimisticSlot);
      }
    });
    
    return merged;
  }, [timeSlots, optimisticSlots]);

  const weekTimeSlots = useMemo(() => {
    if (!selectedField) return [];
    
    const weekEndTime = new Date(weekStart);
    weekEndTime.setDate(weekStart.getDate() + 7);
    
    return mergedTimeSlots.filter(slot => {
      const slotStart = new Date(Number(slot.range.start) / 1000000);
      return slot.field === selectedField && 
             slotStart >= weekStart && 
             slotStart < weekEndTime;
    });
  }, [mergedTimeSlots, selectedField, weekStart]);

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

  const handleClearMoneyFields = () => {
    setAddedMatchDiscount(0);
    setAddedTrainingDiscount(0);
    setAddedFee(0);
  };

  const getSlotKey = (day: Date, hour: number): string => {
    const slotStart = new Date(day);
    slotStart.setHours(hour, 0, 0, 0);
    return `${selectedField}_${slotStart.getTime()}`;
  };

  const getBookerName = (bookingId: string): string => {
    const booking = bookingLookup.get(bookingId);
    if (!booking) return '';
    
    const userProfile = allUsers.find(user => user.id === booking.user);
    return userProfile?.name || '';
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

  const handleSlotClick = async (day: Date, hour: number) => {
    if (!selectedField || !currentTime) return;

    const slotStart = new Date(day);
    slotStart.setHours(hour, 0, 0, 0);
    const slotEnd = new Date(slotStart);
    slotEnd.setHours(hour + 1, 0, 0, 0);

    const now = new Date(Number(currentTime) / 1000000);
    const isPastTime = slotStart < now;

    const slotKey = getSlotKey(day, hour);

    if (pendingOperations.has(slotKey)) {
      return;
    }

    const existingSlot = weekTimeSlots.find(slot => {
      const slotStartTime = new Date(Number(slot.range.start) / 1000000);
      return slotStartTime.getTime() === slotStart.getTime();
    });

    if (existingSlot?.booking_id) {
      const booking = bookingLookup.get(existingSlot.booking_id);
      if (booking) {
        setSelectedBooking(booking);
        setIsBookingDialogOpen(true);
      }
      return;
    }

    if (isPastTime && !existingSlot) {
      return;
    }

    setPendingOperations(prev => new Set(prev).add(slotKey));

    if (existingSlot) {
      if (existingSlot.booking_id) {
        setBookedSlotWarningOpen(true);
        setPendingOperations(prev => {
          const newSet = new Set(prev);
          newSet.delete(slotKey);
          return newSet;
        });
        return;
      }

      if (existingSlot.available) {
        try {
          await deleteTimeSlot.mutateAsync(existingSlot.id);
          toast.success(t('admin.timeSlotDeleted'));
        } catch (error) {
          toast.error(t('admin.timeSlotDeleteError'));
        } finally {
          setPendingOperations(prev => {
            const newSet = new Set(prev);
            newSet.delete(slotKey);
            return newSet;
          });
        }
      } else {
        const updatedSlot: TimeSlot = {
          ...existingSlot,
          available: true,
          updated: currentTime,
        };
        
        setOptimisticSlots(prev => new Map(prev).set(slotKey, updatedSlot));
        
        try {
          await updateTimeSlot.mutateAsync(updatedSlot);
          setOptimisticSlots(prev => {
            const newMap = new Map(prev);
            newMap.delete(slotKey);
            return newMap;
          });
          toast.success(t('admin.timeSlotEnabled'));
        } catch (error) {
          setOptimisticSlots(prev => {
            const newMap = new Map(prev);
            newMap.delete(slotKey);
            return newMap;
          });
          toast.error(t('admin.timeSlotUpdateError'));
        } finally {
          setPendingOperations(prev => {
            const newSet = new Set(prev);
            newSet.delete(slotKey);
            return newSet;
          });
        }
      }
    } else {
      const slotId = `slot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const newSlot: TimeSlot = {
        id: slotId,
        field: selectedField,
        range: {
          start: BigInt(slotStart.getTime() * 1000000),
          end: BigInt(slotEnd.getTime() * 1000000),
        },
        available: true,
        booking_id: undefined,
        added_match_discount: {
          amount: addedMatchDiscount,
          currency: selectedFieldData?.default_match_price.currency || 'USD',
        },
        added_training_discount: {
          amount: addedTrainingDiscount,
          currency: selectedFieldData?.default_training_price.currency || 'USD',
        },
        added_fee: {
          amount: addedFee,
          currency: selectedFieldData?.default_match_price.currency || 'USD',
        },
        created: currentTime,
        updated: currentTime,
      };

      setOptimisticSlots(prev => new Map(prev).set(slotKey, newSlot));

      try {
        await createTimeSlot.mutateAsync(newSlot);
        setOptimisticSlots(prev => {
          const newMap = new Map(prev);
          newMap.delete(slotKey);
          return newMap;
        });
        toast.success(t('admin.timeSlotCreated'));
      } catch (error) {
        setOptimisticSlots(prev => {
          const newMap = new Map(prev);
          newMap.delete(slotKey);
          return newMap;
        });
        toast.error(t('admin.timeSlotCreateError'));
      } finally {
        setPendingOperations(prev => {
          const newSet = new Set(prev);
          newSet.delete(slotKey);
          return newSet;
        });
      }
    }
  };

  const getSlotState = (day: Date, hour: number) => {
    if (!selectedField || !currentTime) return 'unavailable';

    const slotStart = new Date(day);
    slotStart.setHours(hour, 0, 0, 0);
    
    const now = new Date(Number(currentTime) / 1000000);
    const isPastTime = slotStart < now;

    if (isPastTime && !weekTimeSlots.find(slot => {
      const slotStartTime = new Date(Number(slot.range.start) / 1000000);
      return slotStartTime.getTime() === slotStart.getTime();
    })) {
      return 'past';
    }

    const existingSlot = weekTimeSlots.find(slot => {
      const slotStartTime = new Date(Number(slot.range.start) / 1000000);
      return slotStartTime.getTime() === slotStart.getTime();
    });
    
    if (existingSlot?.booking_id) {
      return 'booked';
    }
    
    if (existingSlot) {
      if (!existingSlot.available) {
        return 'unavailable';
      }
      return 'available';
    }
    
    return 'empty';
  };

  const getSlotColor = (state: string, isPending: boolean) => {
    const baseClasses = isPending 
      ? 'opacity-60 cursor-wait' 
      : '';
    
    switch (state) {
      case 'available': 
        return `bg-green-100 hover:bg-green-200 border-green-300 text-green-800 ${baseClasses}`;
      
      case 'booked': 
        return `bg-blue-100 hover:bg-blue-200 border-blue-300 text-blue-800 ${baseClasses}`;
      
      case 'past': 
        return `bg-gray-100 border-gray-300 text-gray-500 cursor-not-allowed ${baseClasses}`;
      
      case 'unavailable': 
        return `bg-red-100 hover:bg-red-200 border-red-300 text-red-800 ${baseClasses}`;
      
      default: 
        return `bg-white hover:bg-gray-50 border-gray-200 ${baseClasses}`;
    }
  };

  const getSlotText = (state: string, day: Date, hour: number) => {
    const timeText = formatTime(new Date(2024, 0, 1, hour, 0));
    
    if (state === 'booked') {
      const slotStart = new Date(day);
      slotStart.setHours(hour, 0, 0, 0);
      const slot = weekTimeSlots.find(s => {
        const slotStartTime = new Date(Number(s.range.start) / 1000000);
        return slotStartTime.getTime() === slotStart.getTime();
      });
      
      if (slot?.booking_id) {
        const bookerName = getBookerName(slot.booking_id);
        return bookerName || t('book.booked');
      }
      return t('book.booked');
    }
    
    return timeText;
  };

  const handleCreateField = async () => {
    if (!newField.name || !newField.sport || !newField.location || !currentTime) {
      toast.error(t('admin.fillRequiredFields'));
      return;
    }

    let imagePath: string | undefined;
    
    if (selectedImage) {
      try {
        const uploadResult = await uploadFile(
          `fields/${Date.now()}_${selectedImage.name}`,
          selectedImage
        );
        imagePath = uploadResult.path;
      } catch (error) {
        toast.error(t('admin.imageUploadError'));
        return;
      }
    }

    const fieldId = `field_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const field: PlayingField = {
      id: fieldId,
      name: newField.name,
      sport: createSportKind(newField.sport),
      location: newField.location,
      image: imagePath,
      default_match_price: {
        amount: newField.matchPrice,
        currency: newField.currency,
      },
      default_training_price: {
        amount: newField.trainingPrice,
        currency: newField.currency,
      },
      earliest_possible_booking_start_time: newField.earliestBookingTime,
      latest_possible_booking_start_time: newField.latestBookingTime,
      supports_pickleball: newField.supportsPickleball,
      available: true,
      created: currentTime,
      updated: currentTime,
    };

    try {
      await createField.mutateAsync(field);
      toast.success(t('admin.fieldCreated'));
      setNewField({ 
        name: '', 
        sport: '', 
        location: '', 
        matchPrice: 0, 
        trainingPrice: 0, 
        currency: 'USD',
        earliestBookingTime: '06:00',
        latestBookingTime: '22:00',
        supportsPickleball: false,
      });
      setSelectedImage(null);
    } catch (error) {
      console.log(error);
      toast.error(t('admin.fieldCreateError'));
    }
  };

  const handleEditFieldById = (fieldId: string) => {
    const field = fields.find(f => f.id === fieldId);
    if (field) {
      setEditingField(field);
    }
  };

  const handleSaveField = async (field: PlayingField) => {
    try {
      await updateField.mutateAsync(field);
      setEditingField(null);
    } catch (error) {
      throw error;
    }
  };

  const handleFieldSelect = (fieldId: string) => {
    setSelectedField(fieldId);
  };

  const isTennisSelected = newField.sport === 'tennis';

  return (
    <div className="space-y-6">
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">{t('admin.overview')}</TabsTrigger>
          <TabsTrigger value="fields">{t('admin.playingFields')}</TabsTrigger>
          <TabsTrigger value="schedule">{t('admin.scheduleManagement')}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <OverviewTab />
        </TabsContent>

        <TabsContent value="fields" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="h-5 w-5" />
                {t('admin.createPlayingField')}
              </CardTitle>
              <CardDescription>{t('admin.addNewField')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="fieldName">{t('admin.fieldName')}</Label>
                  <Input
                    id="fieldName"
                    value={newField.name}
                    onChange={(e) => setNewField({ ...newField, name: e.target.value })}
                    placeholder={t('admin.enterFieldName')}
                  />
                </div>
                <div>
                  <Label htmlFor="sport">{t('admin.sport')}</Label>
                  <Select value={newField.sport} onValueChange={(value) => setNewField({ ...newField, sport: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('admin.selectSport')} />
                    </SelectTrigger>
                    <SelectContent>
                      {SPORTS.map((sport) => (
                        <SelectItem key={sport.value} value={sport.value}>
                          {t(sport.labelKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {isTennisSelected && (
                  <div className="md:col-span-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="pickleball"
                        checked={newField.supportsPickleball}
                        onCheckedChange={(checked) => 
                          setNewField({ ...newField, supportsPickleball: checked === true })
                        }
                      />
                      <Label htmlFor="pickleball" className="cursor-pointer">
                        {t('admin.pickleball')}
                      </Label>
                    </div>
                  </div>
                )}
                <div>
                  <Label htmlFor="location">{t('bookingDetails.location')}</Label>
                  <Input
                    id="location"
                    value={newField.location}
                    onChange={(e) => setNewField({ ...newField, location: e.target.value })}
                    placeholder={t('admin.enterLocation')}
                  />
                </div>
                <div>
                  <Label htmlFor="currency">{t('admin.currency')}</Label>
                  <Select value={newField.currency} onValueChange={(value) => setNewField({ ...newField, currency: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">USD</SelectItem>
                      <SelectItem value="EUR">EUR</SelectItem>
                      <SelectItem value="GBP">GBP</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="matchPrice">{t('admin.matchPrice')}</Label>
                  <Input
                    id="matchPrice"
                    type="number"
                    step="0.01"
                    value={newField.matchPrice}
                    onChange={(e) => setNewField({ ...newField, matchPrice: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label htmlFor="trainingPrice">{t('admin.trainingPrice')}</Label>
                  <Input
                    id="trainingPrice"
                    type="number"
                    step="0.01"
                    value={newField.trainingPrice}
                    onChange={(e) => setNewField({ ...newField, trainingPrice: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label htmlFor="earliestBookingTime">{t('admin.earliestBookingTime')}</Label>
                  <Input
                    id="earliestBookingTime"
                    type="time"
                    value={newField.earliestBookingTime}
                    onChange={(e) => setNewField({ ...newField, earliestBookingTime: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="latestBookingTime">{t('admin.latestBookingTime')}</Label>
                  <Input
                    id="latestBookingTime"
                    type="time"
                    value={newField.latestBookingTime}
                    onChange={(e) => setNewField({ ...newField, latestBookingTime: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <p className="text-sm text-muted-foreground mb-2">{t('admin.bookingTimeRangeHelp')}</p>
                </div>
                <div className="md:col-span-2">
                  <Label htmlFor="image">{t('admin.fieldImage')}</Label>
                  <Input
                    id="image"
                    type="file"
                    accept="image/*"
                    onChange={(e) => setSelectedImage(e.target.files?.[0] || null)}
                  />
                </div>
              </div>
              <Button onClick={handleCreateField} disabled={createField.isPending}>
                {createField.isPending ? t('admin.creating') : t('admin.createField')}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('admin.existingFields')}</CardTitle>
              <CardDescription>{t('admin.manageFields')}</CardDescription>
            </CardHeader>
            <CardContent>
              <PlayingFieldGrid 
                fields={fields}
                onFieldSelect={() => {}}
                showPrices={true}
                compact={true}
                editable={false}
                showEditButton={true}
                onEditField={handleEditFieldById}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('admin.scheduleManagement')}</CardTitle>
              <CardDescription>{t('admin.manageTimeSlots')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label>{t('admin.selectPlayingField')}</Label>
                  <div className="mt-2">
                    <PlayingFieldGrid 
                      fields={fields}
                      selectedFieldId={selectedField}
                      onFieldSelect={handleFieldSelect}
                      showPrices={true}
                      compact={true}
                      editable={true}
                    />
                  </div>
                </div>

                {selectedField && selectedFieldData && (
                  <>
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

                    <div className="grid grid-cols-4 gap-4 p-4 border rounded-lg">
                      <div>
                        <Label htmlFor="matchDiscount">{t('admin.matchDiscount')}</Label>
                        <Input
                          id="matchDiscount"
                          type="number"
                          step="0.01"
                          value={addedMatchDiscount}
                          onChange={(e) => setAddedMatchDiscount(parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="trainingDiscount">{t('admin.trainingDiscount')}</Label>
                        <Input
                          id="trainingDiscount"
                          type="number"
                          step="0.01"
                          value={addedTrainingDiscount}
                          onChange={(e) => setAddedTrainingDiscount(parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="addedFee">{t('admin.addedFee')}</Label>
                        <Input
                          id="addedFee"
                          type="number"
                          step="0.01"
                          value={addedFee}
                          onChange={(e) => setAddedFee(parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="flex items-end">
                        <Button variant="outline" onClick={handleClearMoneyFields} className="w-full">
                          <RotateCcw className="h-4 w-4 mr-2" />
                          {t('admin.clear')}
                        </Button>
                      </div>
                    </div>

                    <div className="border rounded-lg overflow-hidden">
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
                            const slotKey = getSlotKey(day, hour);
                            const isPending = pendingOperations.has(slotKey);
                            const colorClass = getSlotColor(state, isPending);
                            const slotText = getSlotText(state, day, hour);
                            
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
                                disabled={isPending || (state === 'past' && !weekTimeSlots.find(slot => {
                                  const slotStart = new Date(Number(slot.range.start) / 1000000);
                                  const targetStart = new Date(day);
                                  targetStart.setHours(hour, 0, 0, 0);
                                  return slotStart.getTime() === targetStart.getTime() && slot.booking_id;
                                }))}
                              >
                                {instructorColor && (
                                  <div 
                                    className="absolute left-1 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white shadow-sm"
                                    style={{ backgroundColor: instructorColor }}
                                  />
                                )}
                                <span className={instructorColor ? 'ml-6' : ''}>
                                  {slotText}
                                </span>
                                {isPending && (
                                  <div className="text-xs mt-1 opacity-75">
                                    {t('admin.updating')}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>

                    <Accordion type="single" collapsible>
                      <AccordionItem value="legend">
                        <AccordionTrigger>{t('admin.colorLegend')}</AccordionTrigger>
                        <AccordionContent>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 bg-green-100 border border-green-300 rounded"></div>
                              <span className="text-sm">{t('book.available')}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 bg-blue-100 border border-blue-300 rounded"></div>
                              <span className="text-sm">{t('book.booked')}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 bg-red-100 border border-red-300 rounded"></div>
                              <span className="text-sm">{t('book.unavailable')}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 bg-gray-100 border border-gray-300 rounded"></div>
                              <span className="text-sm">{t('book.pastTime')}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 bg-white border border-gray-200 rounded"></div>
                              <span className="text-sm">{t('admin.emptySlot')}</span>
                            </div>
                          </div>
                          <div className="mt-4 text-sm text-muted-foreground">
                            <p><strong>{t('admin.clickBehavior')}</strong></p>
                            <ul className="list-disc list-inside space-y-1 mt-2">
                              <li>{t('admin.emptySlotClick')}</li>
                              <li>{t('admin.availableUnavailableSlots')}</li>
                              <li>{t('admin.bookedSlots')}</li>
                              <li>{t('admin.pastEmptySlots')}</li>
                            </ul>
                            <p className="mt-2"><strong>{t('admin.adminView')}</strong></p>
                            <p className="mt-2"><strong>{t('admin.optimisticUpdates')}</strong></p>
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <BookingDialog
        booking={selectedBooking}
        isOpen={isBookingDialogOpen}
        onClose={() => {
          setIsBookingDialogOpen(false);
          setSelectedBooking(null);
        }}
        isPastTime={selectedBooking ? new Date(Number(selectedBooking.time.start) / 1000000) < new Date(Number(currentTime || BigInt(0)) / 1000000) : false}
      />

      <EditFieldDialog
        field={editingField}
        isOpen={!!editingField}
        onClose={() => setEditingField(null)}
        onSave={handleSaveField}
      />

      <AlertDialog open={bookedSlotWarningOpen} onOpenChange={setBookedSlotWarningOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('admin.cannotRemoveSlot')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('admin.cannotRemoveSlotDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setBookedSlotWarningOpen(false)}>
              {t('common.close')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
