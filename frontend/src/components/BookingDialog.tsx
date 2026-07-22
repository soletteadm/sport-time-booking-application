import { useState, useEffect } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Checkbox } from '@/components/ui/checkbox';
import { Calendar, Clock, MapPin, DollarSign, MessageSquare, CheckCircle, AlertCircle, X, Info, Search, User } from 'lucide-react';
import { useCreateBooking, useGetCurrentTime, useGetInstructors, useGetCallerUserProfile, useSearchUsers, useIsCallerAdmin } from '../hooks/useQueries';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { toast } from 'sonner';
import { BookingState, PaymentStatus } from '../backend';
import { Principal } from '@dfinity/principal';
import type { PlayingField, TimeSlot, Booking, GameKind, UserProfile } from '../backend';

interface BookingDialogProps {
  timeSlot: TimeSlot | null;
  field: PlayingField | undefined;
  isOpen: boolean;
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

function createGameKind(gameType: string): GameKind {
  switch (gameType) {
    case 'training': return { __kind__: 'training', training: null };
    case 'match': return { __kind__: 'match', match: null };
    default: return { __kind__: 'match', match: null };
  }
}

export function BookingDialog({ timeSlot, field, isOpen, onClose }: BookingDialogProps) {
  const [gameType, setGameType] = useState<string>('');
  const [selectedInstructor, setSelectedInstructor] = useState<string>('');
  const [bookingMessage, setBookingMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isPickleball, setIsPickleball] = useState<boolean>(false);
  
  const { identity, login } = useInternetIdentity();
  const { data: currentTime } = useGetCurrentTime();
  const { data: instructors = [] } = useGetInstructors();
  const { data: userProfile, isLoading: profileLoading } = useGetCallerUserProfile();
  const { data: isAdmin = false } = useIsCallerAdmin();
  const { data: searchResults = [] } = useSearchUsers(userSearchQuery);
  const createBooking = useCreateBooking();
  const { t } = useLanguage();
  const navigate = useNavigate();

  // Check if user is authenticated (not anonymous)
  const isAuthenticated = !!identity && !identity.getPrincipal().isAnonymous();

  // Check if profile is incomplete (missing name, email, or mobile_phone) - ensure it's always boolean
  const isProfileIncomplete = Boolean(isAuthenticated && userProfile && (!userProfile.name || !userProfile.email || !userProfile.mobile_phone));

  // Check if user is missing email specifically
  const isMissingEmail = Boolean(isAuthenticated && userProfile && !userProfile.email);

  // Check if error message contains "user" and "profile" keywords
  const isProfileRelatedError = errorMessage.toLowerCase().includes('user') && errorMessage.toLowerCase().includes('profile');

  // Truncate error message to first 35 characters
  const truncatedErrorMessage = errorMessage.length > 35 ? errorMessage.substring(0, 35) + '...' : errorMessage;

  // Check if field supports pickleball
  const supportsPickleball = field?.supports_pickleball || false;

  // Reset form when dialog opens/closes
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setGameType('');
      setSelectedInstructor('');
      setBookingMessage('');
      setErrorMessage('');
      setUserSearchQuery('');
      setSelectedUser(null);
      setIsPickleball(false);
      onClose();
    }
  };

  // Clear selected user when search query changes
  useEffect(() => {
    if (userSearchQuery.trim().length === 0) {
      setSelectedUser(null);
    }
  }, [userSearchQuery]);

  const handleGoToProfile = () => {
    onClose();
    navigate({ to: '/my-pages' });
  };

  const handleDismissError = () => {
    setErrorMessage('');
  };

  const handleLogin = async () => {
    try {
      await login();
    } catch (error: any) {
      console.error('Login error:', error);
      toast.error(t('nav.loggingIn'));
    }
  };

  const handleSelectUser = (user: UserProfile) => {
    setSelectedUser(user);
    setUserSearchQuery(user.name);
  };

  if (!timeSlot || !field || !isOpen) {
    return null;
  }

  // Calculate total price based on game type
  const getTotalPrice = () => {
    const basePrice = gameType === 'training' 
      ? field.default_training_price 
      : field.default_match_price;
    
    const matchDiscount = gameType === 'match' ? timeSlot.added_match_discount.amount : 0;
    const trainingDiscount = gameType === 'training' ? timeSlot.added_training_discount.amount : 0;
    const addedFee = timeSlot.added_fee.amount;
    
    const total = basePrice.amount - matchDiscount - trainingDiscount + addedFee;
    
    return {
      amount: Math.max(0, total), // Ensure non-negative
      currency: basePrice.currency
    };
  };

  const totalPrice = getTotalPrice();

  const handleSubmit = async () => {
    // Clear any previous error
    setErrorMessage('');

    if (!isAuthenticated) {
      toast.error(t('booking.pleaseLogin'));
      return;
    }

    if (!gameType) {
      toast.error(t('booking.selectGameTypeError'));
      return;
    }

    if (gameType === 'training' && !selectedInstructor) {
      toast.error(t('booking.selectInstructorError'));
      return;
    }

    if (!currentTime) {
      toast.error(t('booking.timeError'));
      return;
    }

    // Determine the booking user
    let bookingUserPrincipal: string;
    if (isAdmin && selectedUser) {
      // Admin is booking on behalf of selected user
      bookingUserPrincipal = selectedUser.id;
    } else {
      // Regular user booking for themselves
      bookingUserPrincipal = identity!.getPrincipal().toString();
    }

    const bookingId = `booking_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Build participants array - automatically include trainer for training bookings
    let participants: Principal[] = [];
    if (gameType === 'training' && selectedInstructor) {
      // Find the selected instructor's principal
      const instructor = instructors.find(inst => inst.id === selectedInstructor);
      if (instructor) {
        // Convert the instructor's id (which is a principal string) to Principal
        try {
          const instructorPrincipal = Principal.fromText(instructor.id);
          participants = [instructorPrincipal];
        } catch (error) {
          setErrorMessage(t('booking.errorCreating'));
          return;
        }
      }
    }
    
    const booking: Booking = {
      id: bookingId,
      user: bookingUserPrincipal,
      field: field.id,
      sport: field.sport,
      game: createGameKind(gameType),
      time: timeSlot.range,
      state: BookingState.pending,
      status_pay: PaymentStatus.unpaid,
      price: totalPrice,
      created: currentTime,
      updated: currentTime,
      updatedBy: identity!.getPrincipal(), // Admin who created the booking
      participants: participants, // Include trainer in participants array for training bookings
      message: bookingMessage.trim(),
      is_pickleball: isPickleball,
    };

    try {
      // Pass both timeslotId and booking to match new backend signature
      await createBooking.mutateAsync({ 
        timeslotId: timeSlot.id, 
        booking 
      });
      toast.success(t('booking.successCreated'));
      onClose();
    } catch (error: any) {
      // Extract error message from backend
      let backendErrorMessage = t('booking.errorCreating');
      
      if (error?.message) {
        // Backend errors often come in the format "Call failed: ... Reject text: <message>"
        const rejectTextMatch = error.message.match(/Reject text:\s*(.+?)(?:\n|$)/);
        if (rejectTextMatch && rejectTextMatch[1]) {
          backendErrorMessage = rejectTextMatch[1].trim();
        } else {
          backendErrorMessage = error.message;
        }
      }
      
      // Display error in the dialog center
      setErrorMessage(backendErrorMessage);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('booking.title')}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Error Message Display - Centered in Dialog with Truncation */}
          {errorMessage && (
            <Alert variant="destructive" className="relative">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t('booking.errorTitle')}</AlertTitle>
              <AlertDescription className="pr-8 flex items-center gap-2">
                <span>{truncatedErrorMessage}</span>
                {errorMessage.length > 35 && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="h-4 w-4 cursor-help flex-shrink-0" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        <p className="text-sm">{errorMessage}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </AlertDescription>
              <Button
                variant="ghost"
                size="sm"
                className="absolute top-2 right-2 h-6 w-6 p-0"
                onClick={handleDismissError}
                aria-label={t('common.close')}
              >
                <X className="h-4 w-4" />
              </Button>
              {isProfileRelatedError && (
                <div className="mt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleGoToProfile}
                    className="w-full"
                  >
                    {t('booking.updateProfile')}
                  </Button>
                </div>
              )}
            </Alert>
          )}

          {/* Field Info */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{field.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span>{formatDate(timeSlot.range.start)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>{formatTime(timeSlot.range.start)} - {formatTime(timeSlot.range.end)}</span>
            </div>
          </div>

          {/* Admin User Search */}
          {isAdmin && (
            <div className="space-y-2">
              <Label htmlFor="userSearch" className="flex items-center gap-2">
                <Search className="h-4 w-4" />
                {t('booking.searchUser')}
              </Label>
              <div className="relative">
                <Input
                  id="userSearch"
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder={t('booking.searchUserPlaceholder')}
                  className="pr-8"
                />
                {selectedUser && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                    <User className="h-4 w-4 text-green-600" />
                  </div>
                )}
              </div>
              {userSearchQuery.trim().length > 0 && searchResults.length > 0 && !selectedUser && (
                <div className="border rounded-md max-h-40 overflow-y-auto">
                  {searchResults.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => handleSelectUser(user)}
                      className="w-full text-left px-3 py-2 hover:bg-muted transition-colors flex items-center gap-2"
                    >
                      <User className="h-4 w-4 text-muted-foreground" />
                      <div className="flex-1">
                        <div className="font-medium">{user.name}</div>
                        <div className="text-sm text-muted-foreground">{user.email}</div>
                        {user.mobile_phone && (
                          <div className="text-xs text-muted-foreground">{user.mobile_phone}</div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {userSearchQuery.trim().length > 0 && searchResults.length === 0 && !selectedUser && (
                <p className="text-sm text-muted-foreground">{t('booking.noUsersFound')}</p>
              )}
              {selectedUser && (
                <div className="p-2 bg-green-50 border border-green-200 rounded-md flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <div className="flex-1">
                    <div className="text-sm font-medium text-green-800">{t('booking.selectedUser')}: {selectedUser.name}</div>
                    <div className="text-xs text-green-700">{selectedUser.email}</div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedUser(null);
                      setUserSearchQuery('');
                    }}
                    className="h-6 w-6 p-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Authentication Status */}
          {isAuthenticated ? (
            <>
              {!isAdmin && isProfileIncomplete ? (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <p className="text-sm text-amber-800 font-medium">
                        {isMissingEmail ? t('booking.completeProfile') : t('booking.profileIncompleteMessage')}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleGoToProfile}
                        className="w-full bg-white hover:bg-amber-50"
                      >
                        {t('booking.goToProfile')}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <p className="text-sm text-green-800 font-medium">
                      {isAdmin && selectedUser 
                        ? `${t('booking.bookingFor')}: ${selectedUser.name}`
                        : t('booking.readyToBook')
                      }
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="space-y-3">
                <p className="text-sm text-blue-800 font-medium">
                  {t('booking.pleaseLogin')}
                </p>
                <Button
                  onClick={handleLogin}
                  className="w-full"
                  variant="default"
                >
                  {t('booking.loginButton')}
                </Button>
              </div>
            </div>
          )}

          {/* Game Type Selection - Only Training and Match */}
          <div className="space-y-2">
            <Label htmlFor="gameType">{t('booking.gameType')}</Label>
            <Select value={gameType} onValueChange={setGameType} disabled={!isAuthenticated || (!isAdmin && isProfileIncomplete)}>
              <SelectTrigger>
                <SelectValue placeholder={t('booking.selectGameType')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="training">{t('booking.training')}</SelectItem>
                <SelectItem value="match">{t('booking.match')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Instructor Selection for Training */}
          {gameType === 'training' && (
            <div className="space-y-2">
              <Label htmlFor="instructor">{t('booking.selectInstructor')}</Label>
              <Select value={selectedInstructor} onValueChange={setSelectedInstructor} disabled={!isAuthenticated || (!isAdmin && isProfileIncomplete)}>
                <SelectTrigger>
                  <SelectValue placeholder={t('booking.chooseInstructor')} />
                </SelectTrigger>
                <SelectContent>
                  {instructors.map((instructor) => (
                    <SelectItem key={instructor.id} value={instructor.id}>
                      {instructor.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Pickleball Checkbox - Only show if field supports pickleball */}
          {supportsPickleball && (
            <div className="flex items-center space-x-2">
              <Checkbox
                id="pickleball"
                checked={isPickleball}
                onCheckedChange={(checked) => setIsPickleball(checked === true)}
                disabled={!isAuthenticated || (!isAdmin && isProfileIncomplete)}
              />
              <Label htmlFor="pickleball" className="cursor-pointer">
                {t('booking.bookAsPickleball')}
              </Label>
            </div>
          )}

          {/* Booking Message */}
          <div className="space-y-2">
            <Label htmlFor="bookingMessage" className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              {t('booking.message')}
            </Label>
            <Textarea
              id="bookingMessage"
              value={bookingMessage}
              onChange={(e) => setBookingMessage(e.target.value)}
              placeholder={t('booking.messagePlaceholder')}
              disabled={!isAuthenticated || (!isAdmin && isProfileIncomplete)}
              rows={3}
              maxLength={500}
            />
            <div className="text-xs text-muted-foreground text-right">
              {bookingMessage.length}/500 {t('booking.characters')}
            </div>
          </div>

          {/* Price Breakdown */}
          <div className="p-3 bg-muted rounded-lg space-y-2">
            <div className="flex justify-between items-center text-sm">
              <span>{t('booking.matchPrice')}:</span>
              <span>{field.default_match_price.amount} {field.default_match_price.currency}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span>{t('booking.trainingPrice')}:</span>
              <span>{field.default_training_price.amount} {field.default_training_price.currency}</span>
            </div>
            
            {gameType && (
              <>
                <hr className="my-2" />
                <div className="flex justify-between items-center text-sm">
                  <span>{t('booking.selected')} ({gameType === 'training' ? t('booking.training') : t('booking.match')}):</span>
                  <span>
                    {gameType === 'training' 
                      ? field.default_training_price.amount 
                      : field.default_match_price.amount} {field.default_match_price.currency}
                  </span>
                </div>
                
                {timeSlot.added_match_discount.amount > 0 && gameType === 'match' && (
                  <div className="flex justify-between items-center text-sm text-green-600">
                    <span>{t('booking.matchDiscount')}:</span>
                    <span>-{timeSlot.added_match_discount.amount} {timeSlot.added_match_discount.currency}</span>
                  </div>
                )}
                
                {timeSlot.added_training_discount.amount > 0 && gameType === 'training' && (
                  <div className="flex justify-between items-center text-sm text-green-600">
                    <span>{t('booking.trainingDiscount')}:</span>
                    <span>-{timeSlot.added_training_discount.amount} {timeSlot.added_training_discount.currency}</span>
                  </div>
                )}
                
                {timeSlot.added_fee.amount > 0 && (
                  <div className="flex justify-between items-center text-sm text-red-600">
                    <span>{t('booking.additionalFee')}:</span>
                    <span>+{timeSlot.added_fee.amount} {timeSlot.added_fee.currency}</span>
                  </div>
                )}
                
                <hr className="my-2" />
                <div className="flex justify-between items-center font-medium">
                  <span className="flex items-center gap-1">
                    <DollarSign className="h-4 w-4" />
                    {t('booking.totalPrice')}:
                  </span>
                  <Badge variant="secondary" className="text-lg">
                    {totalPrice.amount} {totalPrice.currency}
                  </Badge>
                </div>
              </>
            )}
          </div>
        </div>

        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            {t('booking.cancel')}
          </Button>
          <Button 
            onClick={handleSubmit}
            disabled={
              !isAuthenticated || 
              (!isAdmin && isProfileIncomplete) ||
              profileLoading ||
              createBooking.isPending || 
              !gameType || 
              (gameType === 'training' && !selectedInstructor)
            }
          >
            {createBooking.isPending ? t('booking.creating') : t('booking.bookNow')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
