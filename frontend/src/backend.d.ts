import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface FileReference {
    hash: string;
    path: string;
}
export interface Money {
    currency: string;
    amount: number;
}
export interface TimeSlot {
    id: string;
    field: string;
    created: bigint;
    available: boolean;
    updated: bigint;
    added_fee: Money;
    added_match_discount: Money;
    added_training_discount: Money;
    booking_id?: string;
    range: TimeSlotRange;
}
export interface TransformationOutput {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export interface TimeSlotRange {
    end: bigint;
    start: bigint;
}
export interface BrevoSettings {
    api_key_header: string;
    enable_email_booking_creation: boolean;
    whatsapp_phone_number?: string;
    hostname: string;
    enable_sms_booking_changed: boolean;
    enable_sms_booking_creation: boolean;
    template_id: string;
    api_endpoint: string;
    enable_email_booking_changed: boolean;
    booking_email?: string;
    enable_whatsapp_notifications?: boolean;
    api_key_value: string;
}
export interface http_header {
    value: string;
    name: string;
}
export interface http_request_result {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export interface PlayingField {
    id: string;
    created: bigint;
    supports_pickleball: boolean;
    default_match_price: Money;
    name: string;
    default_training_price: Money;
    available: boolean;
    sport: SportKind;
    updated: bigint;
    image?: string;
    location: string;
    latest_possible_booking_start_time: string;
    earliest_possible_booking_start_time: string;
}
export interface UserApprovalInfo {
    status: ApprovalStatus;
    principal: Principal;
}
export interface SysRoot {
    id: string;
    created: bigint;
    name: string;
    isroot: boolean;
    updated: bigint;
}
export interface ShoppingItem {
    productName: string;
    currency: string;
    quantity: bigint;
    priceInCents: bigint;
    productDescription: string;
}
export interface TransformationInput {
    context: Uint8Array;
    response: http_request_result;
}
export type SportKind = {
    __kind__: "other";
    other: string;
} | {
    __kind__: "squash";
    squash: null;
} | {
    __kind__: "tableTennis";
    tableTennis: null;
} | {
    __kind__: "padel";
    padel: null;
} | {
    __kind__: "tennis";
    tennis: null;
} | {
    __kind__: "badminton";
    badminton: null;
};
export interface Booking {
    id: string;
    field: string;
    created: bigint;
    participants: Array<Principal>;
    game: GameKind;
    time: TimeSlotRange;
    user: string;
    sport: SportKind;
    updatedBy: Principal;
    state: BookingState;
    message: string;
    updated: bigint;
    is_pickleball: boolean;
    status_pay: PaymentStatus;
    price: Money;
}
export type StripeSessionStatus = {
    __kind__: "completed";
    completed: {
        userPrincipal?: string;
        response: string;
    };
} | {
    __kind__: "failed";
    failed: {
        error: string;
    };
};
export interface StripeConfiguration {
    allowedCountries: Array<string>;
    secretKey: string;
}
export type GameKind = {
    __kind__: "match";
    match: null;
} | {
    __kind__: "other";
    other: string;
} | {
    __kind__: "training";
    training: null;
};
export interface UserProfile {
    id: string;
    created: bigint;
    thumbnail_image?: string;
    active: boolean;
    isinstructor: boolean;
    mobile_phone?: string;
    name: string;
    email: string;
    isroot: boolean;
    updated: bigint;
    profile_color?: string;
}
export enum ApprovalStatus {
    pending = "pending",
    approved = "approved",
    rejected = "rejected"
}
export enum BookingState {
    cancelled = "cancelled",
    pending = "pending",
    completed = "completed",
    confirmed = "confirmed"
}
export enum PaymentStatus {
    paid = "paid",
    refunded = "refunded",
    cardpaid = "cardpaid",
    unpaid = "unpaid"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    admin_createPlayingField(field: PlayingField): Promise<void>;
    admin_createSysRoot(sysRoot: SysRoot): Promise<void>;
    admin_createTimeSlot(slot: TimeSlot): Promise<void>;
    admin_createUserProfile(userPrincipalTex: string, profile: UserProfile): Promise<void>;
    admin_deleteBooking(bookingId: string): Promise<void>;
    admin_deleteTimeSlot(timeSlotId: string): Promise<void>;
    admin_deleteUserProfile(user: Principal): Promise<void>;
    admin_getAllUserProfiles(): Promise<{
        profiles: Array<UserProfile>;
        roles: Array<[string, UserRole]>;
    }>;
    admin_setBrevoSettings(settings: BrevoSettings): Promise<void>;
    admin_updatePlayingField(field: PlayingField): Promise<void>;
    admin_updateSysRoot(sysRoot: SysRoot): Promise<void>;
    admin_updateUserAccess(userPrincipalText: string, newRole: UserRole): Promise<void>;
    admin_updateUserProfile(userPrincipalTex: string, profile: UserProfile, newUserRole: UserRole): Promise<void>;
    admin_updateUserProfileDirect(user: Principal, profile: UserProfile): Promise<void>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    createBooking(timeslotId: string, booking: Booking): Promise<void>;
    createCheckoutSession(items: Array<ShoppingItem>, successUrl: string, cancelUrl: string): Promise<string>;
    dropFileReference(path: string): Promise<void>;
    getAllUserProfiles(): Promise<Array<UserProfile>>;
    getAvailablePlayingFields(): Promise<Array<PlayingField>>;
    getAvailableTimeSlots(fieldId: string, startTime: bigint, endTime: bigint): Promise<Array<TimeSlot>>;
    getBookings(): Promise<Array<Booking>>;
    getBookingsByField(fieldId: string): Promise<Array<Booking>>;
    getBookingsByPaymentStatus(status: PaymentStatus): Promise<Array<Booking>>;
    getBookingsByState(state: BookingState): Promise<Array<Booking>>;
    getBookingsByUser(userId: string): Promise<Array<Booking>>;
    getBrevoSettings(): Promise<BrevoSettings | null>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getCurrentTime(): Promise<bigint>;
    getFileReference(path: string): Promise<FileReference>;
    getPlayingFields(): Promise<Array<PlayingField>>;
    getPlayingFieldsBySport(sport: SportKind): Promise<Array<PlayingField>>;
    getStripeSessionStatus(sessionId: string): Promise<StripeSessionStatus>;
    getSysRoots(): Promise<Array<SysRoot>>;
    getTimeSlots(): Promise<Array<TimeSlot>>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    initializeAccessControl(): Promise<void>;
    isCallerAdmin(): Promise<boolean>;
    isCallerApproved(): Promise<boolean>;
    isStripeConfigured(): Promise<boolean>;
    listApprovals(): Promise<Array<UserApprovalInfo>>;
    listFileReferences(): Promise<Array<FileReference>>;
    registerFileReference(path: string, hash: string): Promise<void>;
    requestApproval(): Promise<void>;
    saveCallerUserProfile(profile: UserProfile): Promise<void>;
    setApproval(user: Principal, status: ApprovalStatus): Promise<void>;
    setStripeConfiguration(config: StripeConfiguration): Promise<void>;
    transform(input: TransformationInput): Promise<TransformationOutput>;
    updateBooking(booking: Booking): Promise<void>;
    updateBookingPaymentStatus(bookingId: string, newStatus: PaymentStatus): Promise<void>;
    updateBookingState(bookingId: string, newState: BookingState): Promise<void>;
    updateTimeSlot(slot: TimeSlot): Promise<void>;
}