import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useActor } from './useActor';
import { Principal } from '@dfinity/principal';
import { BookingState, PaymentStatus, UserRole } from '../backend';
import type { 
  UserProfile, 
  Booking, 
  PlayingField, 
  TimeSlot, 
  SysRoot,
  SportKind,
  StripeConfiguration,
  BrevoSettings,
  ShoppingItem,
  Money,
  StripeSessionStatus
} from '../backend';

// User Profile Queries
export function useGetCallerUserProfile() {
  const { actor, isFetching: actorFetching } = useActor();

  const query = useQuery<UserProfile | null>({
    queryKey: ['currentUserProfile'],
    queryFn: async () => {
      if (!actor) throw new Error('Actor not available');
      return actor.getCallerUserProfile();
    },
    enabled: !!actor && !actorFetching,
    retry: false,
  });

  return {
    ...query,
    isLoading: actorFetching || query.isLoading,
    isFetched: !!actor && query.isFetched,
  };
}

export function useSaveCallerUserProfile() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (profile: UserProfile) => {
      if (!actor) throw new Error('Actor not available');
      return actor.saveCallerUserProfile(profile);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
    },
  });
}

export function useGetAllUserProfiles() {
  const { actor, isFetching } = useActor();

  return useQuery<UserProfile[]>({
    queryKey: ['allUserProfiles'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAllUserProfiles();
    },
    enabled: !!actor && !isFetching,
  });
}

// Admin-only: Get all user profiles with role mappings
export function useAdminGetAllUserProfiles() {
  const { actor, isFetching } = useActor();

  return useQuery<{ profiles: UserProfile[]; roles: [string, UserRole][] }>({
    queryKey: ['adminAllUserProfiles'],
    queryFn: async () => {
      if (!actor) return { profiles: [], roles: [] };
      return actor.admin_getAllUserProfiles();
    },
    enabled: !!actor && !isFetching,
  });
}

// Admin-only: Update user access role
export function useAdminUpdateUserAccess() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ userPrincipalText, newRole }: { userPrincipalText: string; newRole: UserRole }) => {
      if (!actor) throw new Error('Actor not available');
      return actor.admin_updateUserAccess(userPrincipalText, newRole);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminAllUserProfiles'] });
      queryClient.invalidateQueries({ queryKey: ['allUserProfiles'] });
    },
  });
}

export function useUpdateUserProfile() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ user, profile }: { user: Principal; profile: UserProfile }) => {
      if (!actor) throw new Error('Actor not available');
      return actor.admin_updateUserProfileDirect(user, profile);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allUserProfiles'] });
      queryClient.invalidateQueries({ queryKey: ['adminAllUserProfiles'] });
    },
  });
}

export function useDeleteUserProfile() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (user: Principal) => {
      if (!actor) throw new Error('Actor not available');
      return actor.admin_deleteUserProfile(user);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allUserProfiles'] });
      queryClient.invalidateQueries({ queryKey: ['adminAllUserProfiles'] });
    },
  });
}

// Get instructors
export function useGetInstructors() {
  const { actor, isFetching } = useActor();

  return useQuery<UserProfile[]>({
    queryKey: ['instructors'],
    queryFn: async () => {
      if (!actor) return [];
      const allUsers = await actor.getAllUserProfiles();
      return allUsers.filter(user => user.isinstructor && user.active);
    },
    enabled: !!actor && !isFetching,
  });
}

// Search users by partial name, email, or phone
export function useSearchUsers(query: string) {
  const { actor, isFetching } = useActor();

  return useQuery<UserProfile[]>({
    queryKey: ['searchUsers', query],
    queryFn: async () => {
      if (!actor || !query || query.trim().length === 0) return [];
      
      // Client-side search through all users
      const allUsers = await actor.getAllUserProfiles();
      const searchLower = query.toLowerCase().trim();
      
      return allUsers.filter(user => {
        const nameMatch = user.name.toLowerCase().includes(searchLower);
        const emailMatch = user.email.toLowerCase().includes(searchLower);
        const phoneMatch = user.mobile_phone?.toLowerCase().includes(searchLower) || false;
        
        return nameMatch || emailMatch || phoneMatch;
      });
    },
    enabled: !!actor && !isFetching && !!query && query.trim().length > 0,
  });
}

// Admin Check
export function useIsCallerAdmin() {
  const { actor, isFetching } = useActor();

  return useQuery<boolean>({
    queryKey: ['isCallerAdmin'],
    queryFn: async () => {
      if (!actor) return false;
      return actor.isCallerAdmin();
    },
    enabled: !!actor && !isFetching,
  });
}

// Bookings
export function useGetBookings() {
  const { actor, isFetching } = useActor();

  return useQuery<Booking[]>({
    queryKey: ['bookings'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getBookings();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useGetBookingsByUser(userId: string) {
  const { actor, isFetching } = useActor();

  return useQuery<Booking[]>({
    queryKey: ['bookings', 'user', userId],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getBookingsByUser(userId);
    },
    enabled: !!actor && !isFetching && !!userId,
  });
}

export function useCreateBooking() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ timeslotId, booking }: { timeslotId: string; booking: Booking }) => {
      if (!actor) throw new Error('Actor not available');
      
      // Backend handles time slot synchronization automatically with new signature
      await actor.createBooking(timeslotId, booking);
      
      return booking;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['timeSlots'] });
      queryClient.invalidateQueries({ queryKey: ['availableTimeSlots'] });
    },
  });
}

export function useUpdateBooking() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (booking: Booking) => {
      if (!actor) throw new Error('Actor not available');
      
      // Backend handles notification internally
      await actor.updateBooking(booking);
      
      return booking;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['timeSlots'] });
      queryClient.invalidateQueries({ queryKey: ['availableTimeSlots'] });
    },
  });
}

// New hook for updating booking payment status by ID
export function useUpdateBookingPaymentStatus() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bookingId, newStatus }: { bookingId: string; newStatus: PaymentStatus }) => {
      if (!actor) throw new Error('Actor not available');
      return actor.updateBookingPaymentStatus(bookingId, newStatus);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['timeSlots'] });
      queryClient.invalidateQueries({ queryKey: ['availableTimeSlots'] });
    },
  });
}

// New hook for updating booking state by ID
export function useUpdateBookingState() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bookingId, newState }: { bookingId: string; newState: BookingState }) => {
      if (!actor) throw new Error('Actor not available');
      return actor.updateBookingState(bookingId, newState);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['timeSlots'] });
      queryClient.invalidateQueries({ queryKey: ['availableTimeSlots'] });
    },
  });
}

// Hook for deleting bookings
export function useDeleteBooking() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (bookingId: string) => {
      if (!actor) throw new Error('Actor not available');
      
      // Backend handles time slot synchronization automatically
      await actor.admin_deleteBooking(bookingId);
      
      return bookingId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['timeSlots'] });
      queryClient.invalidateQueries({ queryKey: ['availableTimeSlots'] });
    },
  });
}

// Playing Fields
export function useGetPlayingFields() {
  const { actor, isFetching } = useActor();

  return useQuery<PlayingField[]>({
    queryKey: ['playingFields'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getPlayingFields();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useGetAvailablePlayingFields() {
  const { actor, isFetching } = useActor();

  return useQuery<PlayingField[]>({
    queryKey: ['availablePlayingFields'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAvailablePlayingFields();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useCreatePlayingField() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (field: PlayingField) => {
      if (!actor) throw new Error('Actor not available');
      return actor.admin_createPlayingField(field);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playingFields'] });
      queryClient.invalidateQueries({ queryKey: ['availablePlayingFields'] });
    },
  });
}

export function useUpdatePlayingField() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (field: PlayingField) => {
      if (!actor) throw new Error('Actor not available');
      return actor.admin_updatePlayingField(field);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playingFields'] });
      queryClient.invalidateQueries({ queryKey: ['availablePlayingFields'] });
    },
  });
}

// Time Slots
export function useGetTimeSlots() {
  const { actor, isFetching } = useActor();

  return useQuery<TimeSlot[]>({
    queryKey: ['timeSlots'],
    queryFn: async () => {
      if (!actor) return [];
      const timeSlots = await actor.getTimeSlots();
      return timeSlots;
    },
    enabled: !!actor && !isFetching,
  });
}

export function useGetAvailableTimeSlots(fieldId: string, startTime: bigint, endTime: bigint) {
  const { actor, isFetching } = useActor();

  return useQuery<TimeSlot[]>({
    queryKey: ['availableTimeSlots', fieldId, startTime.toString(), endTime.toString()],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAvailableTimeSlots(fieldId, startTime, endTime);
    },
    enabled: !!actor && !isFetching && !!fieldId,
  });
}

export function useCreateTimeSlot() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slot: TimeSlot) => {
      if (!actor) throw new Error('Actor not available');
      return actor.admin_createTimeSlot(slot);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timeSlots'] });
      queryClient.invalidateQueries({ queryKey: ['availableTimeSlots'] });
    },
  });
}

export function useUpdateTimeSlot() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slot: TimeSlot) => {
      if (!actor) throw new Error('Actor not available');
      return actor.updateTimeSlot(slot);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timeSlots'] });
      queryClient.invalidateQueries({ queryKey: ['availableTimeSlots'] });
    },
  });
}

// Hook for deleting time slots
export function useDeleteTimeSlot() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (timeSlotId: string) => {
      if (!actor) throw new Error('Actor not available');
      return actor.admin_deleteTimeSlot(timeSlotId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timeSlots'] });
      queryClient.invalidateQueries({ queryKey: ['availableTimeSlots'] });
    },
  });
}

// Stripe Configuration
export function useIsStripeConfigured() {
  const { actor, isFetching } = useActor();

  return useQuery<boolean>({
    queryKey: ['isStripeConfigured'],
    queryFn: async () => {
      if (!actor) return false;
      return actor.isStripeConfigured();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useGetStripeConfiguration() {
  const { actor, isFetching } = useActor();

  return useQuery<StripeConfiguration | null>({
    queryKey: ['stripeConfiguration'],
    queryFn: async () => {
      if (!actor) return null;
      // This requires backend to implement getStripeConfiguration() method
      // @ts-ignore - Method will be available once backend is updated
      return actor.getStripeConfiguration ? await actor.getStripeConfiguration() : null;
    },
    enabled: !!actor && !isFetching,
  });
}

export function useSetStripeConfiguration() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (config: StripeConfiguration) => {
      if (!actor) throw new Error('Actor not available');
      return actor.setStripeConfiguration(config);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['isStripeConfigured'] });
      queryClient.invalidateQueries({ queryKey: ['stripeConfiguration'] });
    },
  });
}

// Brevo Settings
export function useGetBrevoSettings() {
  const { actor, isFetching } = useActor();

  return useQuery<BrevoSettings | null>({
    queryKey: ['brevoSettings'],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getBrevoSettings();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useSetBrevoSettings() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: BrevoSettings) => {
      if (!actor) throw new Error('Actor not available');
      return actor.admin_setBrevoSettings(settings);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brevoSettings'] });
    },
  });
}

// Stripe Session Status
export function useGetStripeSessionStatus(sessionId: string) {
  const { actor, isFetching } = useActor();

  return useQuery<StripeSessionStatus>({
    queryKey: ['stripeSessionStatus', sessionId],
    queryFn: async () => {
      if (!actor) throw new Error('Actor not available');
      return actor.getStripeSessionStatus(sessionId);
    },
    enabled: !!actor && !isFetching && !!sessionId,
    retry: false,
  });
}

// Checkout Session
export type CheckoutSession = {
  id: string;
  url: string;
};

export function useCreateCheckoutSession() {
  const { actor } = useActor();

  return useMutation({
    mutationFn: async ({ items, successUrl, cancelUrl }: { 
      items: ShoppingItem[]; 
      successUrl: string; 
      cancelUrl: string; 
    }): Promise<CheckoutSession> => {
      if (!actor) throw new Error('Actor not available');
      
      const result = await actor.createCheckoutSession(items, successUrl, cancelUrl);
      const session = JSON.parse(result) as CheckoutSession;
      
      return session;
    },
  });
}

// Current Time
export function useGetCurrentTime() {
  const { actor, isFetching } = useActor();

  return useQuery<bigint>({
    queryKey: ['currentTime'],
    queryFn: async () => {
      if (!actor) return BigInt(Date.now() * 1000000);
      return actor.getCurrentTime();
    },
    enabled: !!actor && !isFetching,
    refetchInterval: 60000, // Refetch every minute
  });
}

// Bulk time slot update for admin
export function useBulkUpdateTimeSlots() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slots: TimeSlot[]) => {
      if (!actor) throw new Error('Actor not available');
      
      // Update all slots sequentially
      for (const slot of slots) {
        await actor.updateTimeSlot(slot);
      }
      
      return slots;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timeSlots'] });
      queryClient.invalidateQueries({ queryKey: ['availableTimeSlots'] });
    },
  });
}
