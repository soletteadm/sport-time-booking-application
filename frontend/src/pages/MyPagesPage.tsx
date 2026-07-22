import { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Calendar, Clock, MapPin, CreditCard, User, Edit, Info, Copy, Check, AlertTriangle } from 'lucide-react';
import { useGetCallerUserProfile, useGetBookingsByUser, useSaveCallerUserProfile, useGetCurrentTime, useGetPlayingFields } from '../hooks/useQueries';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { PaymentDialog } from '../components/PaymentDialog';
import { toast } from 'sonner';
import { BookingState, PaymentStatus } from '../backend';
import type { UserProfile, Booking, SportKind } from '../backend';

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

export function MyPagesPage() {
  const { identity } = useInternetIdentity();
  const { t } = useLanguage();
  const { data: userProfile, refetch: refetchProfile, isLoading: profileLoading, isFetched } = useGetCallerUserProfile();
  const { data: bookings = [] } = useGetBookingsByUser(userProfile?.id || '');
  const { data: playingFields = [] } = useGetPlayingFields();
  const { data: currentTime } = useGetCurrentTime();
  const saveProfile = useSaveCallerUserProfile();
  
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editedProfile, setEditedProfile] = useState<Partial<UserProfile>>({
    name: '',
    email: '',
    mobile_phone: '',
  });
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [activeTab, setActiveTab] = useState('bookings');
  const [showAllBookings, setShowAllBookings] = useState(() => {
    const saved = localStorage.getItem('myBookingsShowAll');
    return saved === 'true';
  });
  const [copiedPrincipal, setCopiedPrincipal] = useState(false);

  useEffect(() => {
    localStorage.setItem('myBookingsShowAll', showAllBookings.toString());
  }, [showAllBookings]);

  // When profile tab is opened and no profile exists, automatically enter edit mode
  useEffect(() => {
    if (activeTab === 'profile' && isFetched && !userProfile && !isEditingProfile) {
      setIsEditingProfile(true);
      setEditedProfile({
        name: '',
        email: '',
        mobile_phone: '',
      });
    }
  }, [activeTab, isFetched, userProfile, isEditingProfile]);

  // Check if profile is incomplete (no profile, no email, or no name)
  const isProfileIncomplete = !userProfile || !userProfile.email || !userProfile.name;

  // Check if contact info is missing - only when we have a profile
  const isContactInfoMissing = userProfile && (!userProfile.email || !userProfile.mobile_phone);
  // Show warning during save operation or when info is actually missing
  const showContactInfoWarning = isContactInfoMissing && !saveProfile.isPending;

  // Helper function to get playing field name from field ID
  const getPlayingFieldName = (fieldId: string): string => {
    const field = playingFields.find(f => f.id === fieldId);
    return field ? field.name : fieldId;
  };

  const getBookingStateLabel = (state: any): string => {
    if (state === BookingState.pending) return t('state.pending');
    if (state === BookingState.confirmed) return t('state.confirmed');
    if (state === BookingState.cancelled) return t('state.cancelled');
    if (state === BookingState.completed) return t('state.completed');
    return t('gameKind.unknown');
  };

  const getPaymentStatusLabel = (status: any): string => {
    if (status === PaymentStatus.unpaid) return t('paymentStatus.unpaid');
    if (status === PaymentStatus.paid) return t('paymentStatus.paid');
    if (status === PaymentStatus.cardpaid) return t('paymentStatus.cardpaid');
    if (status === PaymentStatus.refunded) return t('paymentStatus.refunded');
    return t('gameKind.unknown');
  };

  const getGameKindLabel = (game: any): string => {
    if (game.__kind__ === 'training') return t('booking.training');
    if (game.__kind__ === 'match') return t('booking.match');
    if (game.__kind__ === 'other') return game.other;
    return t('gameKind.unknown');
  };

  const getSportKindLabel = (sport: SportKind): string => {
    if (sport.__kind__ === 'tennis') return t('sport.tennis');
    if (sport.__kind__ === 'padel') return t('sport.padel');
    if (sport.__kind__ === 'badminton') return t('sport.badminton');
    if (sport.__kind__ === 'squash') return t('sport.squash');
    if (sport.__kind__ === 'tableTennis') return t('sport.tableTennis');
    if (sport.__kind__ === 'other') return sport.other;
    return t('sport.unknown');
  };

  const handleCopyPrincipal = async () => {
    if (!identity) return;
    const principalId = identity.getPrincipal().toString();
    try {
      await navigator.clipboard.writeText(principalId);
      setCopiedPrincipal(true);
      toast.success('Principal ID copied to clipboard');
      setTimeout(() => setCopiedPrincipal(false), 2000);
    } catch (error) {
      toast.error('Failed to copy Principal ID');
    }
  };

  if (!identity) {
    return (
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold">{t('myPages.title')}</h1>
        <p className="text-muted-foreground">{t('booking.loginRequired')}</p>
      </div>
    );
  }

  const principalId = identity.getPrincipal().toString();

  const handleEditProfile = () => {
    if (userProfile) {
      setEditedProfile({ ...userProfile });
    } else {
      setEditedProfile({
        name: '',
        email: '',
        mobile_phone: '',
      });
    }
    setIsEditingProfile(true);
  };

  const handleSaveProfile = async () => {
    if (!currentTime) return;

    // Validate required fields
    if (!editedProfile.name || !editedProfile.name.trim()) {
      toast.error(t('admin.userUpdateError') + ': ' + t('myPages.name') + ' is required');
      return;
    }

    if (!editedProfile.email || !editedProfile.email.trim()) {
      toast.error(t('admin.userUpdateError') + ': ' + t('myPages.email') + ' is required');
      return;
    }

    // Create or update profile
    const profileToSave: UserProfile = {
      id: userProfile?.id || identity.getPrincipal().toString(),
      name: editedProfile.name.trim(),
      email: editedProfile.email.trim(),
      mobile_phone: editedProfile.mobile_phone?.trim() || undefined,
      isroot: userProfile?.isroot || false,
      isinstructor: userProfile?.isinstructor || false,
      active: userProfile?.active !== undefined ? userProfile.active : true,
      created: userProfile?.created || currentTime,
      updated: currentTime,
    };

    try {
      await saveProfile.mutateAsync(profileToSave);
      
      // Show success message without clearing input fields
      toast.success(t('myPages.profileSaved'));
      
      // Automatically refresh profile data after successful save
      await refetchProfile();
      
      // Exit edit mode after successful save
      setIsEditingProfile(false);
    } catch (error) {
      toast.error(t('admin.userUpdateError'));
    }
  };

  const handleCancelEdit = () => {
    // If no profile exists, keep the form visible but reset fields
    if (!userProfile) {
      setEditedProfile({
        name: '',
        email: '',
        mobile_phone: '',
      });
    } else {
      setIsEditingProfile(false);
      setEditedProfile({});
    }
  };

  const canPayForBooking = (booking: Booking): boolean => {
    return booking.status_pay === PaymentStatus.unpaid && 
           (booking.state === BookingState.pending || booking.state === BookingState.confirmed);
  };

  // Filter bookings based on toggle state
  const filteredBookings = showAllBookings 
    ? bookings 
    : bookings.filter(booking => {
        if (!currentTime) return true;
        const bookingEndTime = Number(booking.time.end);
        const now = Number(currentTime);
        return bookingEndTime > now;
      });

  // Determine if we should show the profile form
  const showProfileForm = isEditingProfile || !userProfile;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t('myPages.title')}</h1>
        
        {/* Principal ID Display */}
        <div className="flex items-center gap-2 bg-muted px-4 py-2 rounded-lg">
          <span className="text-sm text-muted-foreground">{t('myPages.principalId')}:</span>
          <code className="text-sm font-mono">{principalId.slice(0, 12)}...</code>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopyPrincipal}
            className="h-6 w-6 p-0"
          >
            {copiedPrincipal ? (
              <Check className="h-3 w-3 text-green-600" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </Button>
        </div>
      </div>

      {/* Profile Warning Label - Displayed when profile is incomplete */}
      {isProfileIncomplete && (
        <Alert variant="destructive" className="border-orange-500 bg-orange-50 dark:bg-orange-950">
          <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
          <AlertDescription className="text-orange-800 dark:text-orange-200 font-semibold">
            {t('myPages.profileWarning')}
          </AlertDescription>
        </Alert>
      )}

      {/* Contact Info Warning - Always visible when info is missing */}
      {showContactInfoWarning && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            {t('myPages.contactInfoMessage')}
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="bookings">{t('myPages.bookings')}</TabsTrigger>
          <TabsTrigger value="profile">{t('myPages.profile')}</TabsTrigger>
        </TabsList>

        <TabsContent value="bookings" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold">{t('myPages.bookings')}</h2>
            <div className="flex items-center gap-4">
              {activeTab === 'bookings' && (
                <div className="flex items-center gap-2">
                  <Label htmlFor="show-all-bookings" className="text-sm cursor-pointer">
                    {t('myPages.showAll')}
                  </Label>
                  <Switch
                    id="show-all-bookings"
                    checked={showAllBookings}
                    onCheckedChange={setShowAllBookings}
                  />
                </div>
              )}
              <Badge variant="secondary">
                {filteredBookings.length} {showAllBookings ? t('admin.manageUsers').toLowerCase() : t('myPages.showFuture').toLowerCase()}
              </Badge>
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-lg text-muted-foreground">
                  {showAllBookings ? t('myPages.noBookings') : t('myPages.noBookings')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {showAllBookings 
                    ? t('home.description')
                    : t('myPages.showAll')
                  }
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredBookings.map((booking) => (
                <Card key={booking.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">
                        {t('bookingDetails.bookingId')} #{booking.id.slice(-8)}
                      </CardTitle>
                      <div className="flex gap-2">
                        <Badge variant="outline">
                          {getBookingStateLabel(booking.state)}
                        </Badge>
                        <Badge 
                          variant={booking.status_pay === PaymentStatus.unpaid ? "destructive" : "default"}
                        >
                          {getPaymentStatusLabel(booking.status_pay)}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <span>{t('bookingDetails.fieldInfo')}: {getPlayingFieldName(booking.field)}</span>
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
                      <div className="space-y-2">
                        <div>
                          <span className="text-sm text-muted-foreground">{t('bookingDetails.sportKind')}: </span>
                          <span>{getSportKindLabel(booking.sport)}</span>
                        </div>
                        <div>
                          <span className="text-sm text-muted-foreground">{t('bookingDetails.gameKind')}: </span>
                          <span>{getGameKindLabel(booking.game)}</span>
                        </div>
                        <div>
                          <span className="text-sm text-muted-foreground">{t('bookingDetails.price')}: </span>
                          <span className="font-semibold">
                            {booking.price.amount} {booking.price.currency}
                          </span>
                        </div>
                        {canPayForBooking(booking) && (
                          <Button 
                            size="sm" 
                            onClick={() => setSelectedBooking(booking)}
                            className="mt-2"
                          >
                            <CreditCard className="h-4 w-4 mr-2" />
                            {t('bookingDetails.paymentStatus')}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5" />
                    {t('myPages.profile')}
                  </CardTitle>
                  <CardDescription>{t('home.userManagementDesc')}</CardDescription>
                </div>
                {!showProfileForm && userProfile && (
                  <Button variant="outline" onClick={handleEditProfile}>
                    <Edit className="h-4 w-4 mr-2" />
                    {t('common.edit')}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {profileLoading ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">{t('common.loading')}</p>
                </div>
              ) : showProfileForm ? (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">{t('myPages.name')} *</Label>
                    <Input
                      id="name"
                      value={editedProfile?.name || ''}
                      onChange={(e) => setEditedProfile(prev => ({ ...prev, name: e.target.value }))}
                      disabled={saveProfile.isPending}
                      placeholder={t('myPages.name')}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="email">{t('myPages.email')} *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={editedProfile?.email || ''}
                      onChange={(e) => setEditedProfile(prev => ({ ...prev, email: e.target.value }))}
                      disabled={saveProfile.isPending}
                      placeholder={t('myPages.email')}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="mobilePhone">{t('myPages.mobile')}</Label>
                    <Input
                      id="mobilePhone"
                      type="tel"
                      value={editedProfile?.mobile_phone || ''}
                      onChange={(e) => setEditedProfile(prev => ({ ...prev, mobile_phone: e.target.value }))}
                      placeholder={t('myPages.mobile')}
                      disabled={saveProfile.isPending}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleSaveProfile} disabled={saveProfile.isPending}>
                      {saveProfile.isPending ? t('common.saving') : t('common.save')}
                    </Button>
                    {userProfile && (
                      <Button variant="outline" onClick={handleCancelEdit} disabled={saveProfile.isPending}>
                        {t('common.cancel')}
                      </Button>
                    )}
                  </div>
                </div>
              ) : userProfile ? (
                <div className="space-y-4">
                  <div>
                    <Label>{t('myPages.name')}</Label>
                    <p className="text-lg">{userProfile.name}</p>
                  </div>
                  <div>
                    <Label>{t('myPages.email')}</Label>
                    <p className="text-lg">{userProfile.email || t('bookingDetails.notAvailable')}</p>
                  </div>
                  <div>
                    <Label>{t('myPages.mobile')}</Label>
                    <p className="text-lg">{userProfile.mobile_phone || t('bookingDetails.notAvailable')}</p>
                  </div>
                  <div>
                    <Label>{t('admin.adminRights')}</Label>
                    <div className="flex gap-2">
                      {userProfile.isroot && <Badge variant="destructive">{t('myPages.admin')}</Badge>}
                      {userProfile.isinstructor && <Badge variant="secondary">{t('myPages.instructor')}</Badge>}
                      <Badge variant={userProfile.active ? "default" : "outline"}>
                        {userProfile.active ? t('myPages.active') : t('myPages.inactive')}
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <Label>{t('myPages.memberSince')}</Label>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(userProfile.created)}
                    </p>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {selectedBooking && (
        <PaymentDialog
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}
    </div>
  );
}
