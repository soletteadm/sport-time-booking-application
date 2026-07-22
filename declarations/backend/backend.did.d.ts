import type { Principal } from '@dfinity/principal';
import type { ActorMethod } from '@dfinity/agent';
import type { IDL } from '@dfinity/candid';

export type ApprovalStatus = { 'pending' : null } |
  { 'approved' : null } |
  { 'rejected' : null };
export interface Booking {
  'id' : string,
  'field' : string,
  'created' : bigint,
  'participants' : Array<Principal>,
  'game' : GameKind,
  'time' : TimeSlotRange,
  'user' : string,
  'sport' : SportKind,
  'updatedBy' : Principal,
  'state' : BookingState,
  'message' : string,
  'updated' : bigint,
  'status_pay' : PaymentStatus,
  'price' : Money,
}
export type BookingState = { 'cancelled' : null } |
  { 'pending' : null } |
  { 'completed' : null } |
  { 'confirmed' : null };
export interface BrevoSettings {
  'api_key_header' : string,
  'enable_email_booking_creation' : boolean,
  'whatsapp_phone_number' : [] | [string],
  'hostname' : string,
  'enable_sms_booking_changed' : boolean,
  'enable_sms_booking_creation' : boolean,
  'template_id' : string,
  'api_endpoint' : string,
  'enable_email_booking_changed' : boolean,
  'booking_email' : [] | [string],
  'enable_whatsapp_notifications' : [] | [boolean],
  'api_key_value' : string,
}
export interface FileReference { 'hash' : string, 'path' : string }
export type GameKind = { 'match' : null } |
  { 'other' : string } |
  { 'training' : null };
export interface Money { 'currency' : string, 'amount' : number }
export type PaymentStatus = { 'paid' : null } |
  { 'refunded' : null } |
  { 'cardpaid' : null } |
  { 'unpaid' : null };
export interface PlayingField {
  'id' : string,
  'created' : bigint,
  'default_match_price' : Money,
  'name' : string,
  'default_training_price' : Money,
  'available' : boolean,
  'sport' : SportKind,
  'updated' : bigint,
  'image' : [] | [string],
  'location' : string,
  'latest_possible_booking_start_time' : string,
  'earliest_possible_booking_start_time' : string,
}
export interface ShoppingItem {
  'productName' : string,
  'currency' : string,
  'quantity' : bigint,
  'priceInCents' : bigint,
  'productDescription' : string,
}
export type SportKind = { 'other' : string } |
  { 'squash' : null } |
  { 'tableTennis' : null } |
  { 'padel' : null } |
  { 'tennis' : null } |
  { 'badminton' : null };
export interface StripeConfiguration {
  'allowedCountries' : Array<string>,
  'secretKey' : string,
}
export type StripeSessionStatus = {
    'completed' : { 'userPrincipal' : [] | [string], 'response' : string }
  } |
  { 'failed' : { 'error' : string } };
export interface SysRoot {
  'id' : string,
  'created' : bigint,
  'name' : string,
  'isroot' : boolean,
  'updated' : bigint,
}
export interface TimeSlot {
  'id' : string,
  'field' : string,
  'created' : bigint,
  'available' : boolean,
  'updated' : bigint,
  'added_fee' : Money,
  'added_match_discount' : Money,
  'added_training_discount' : Money,
  'booking_id' : [] | [string],
  'range' : TimeSlotRange,
}
export interface TimeSlotRange { 'end' : bigint, 'start' : bigint }
export interface TransformationInput {
  'context' : Uint8Array | number[],
  'response' : http_request_result,
}
export interface TransformationOutput {
  'status' : bigint,
  'body' : Uint8Array | number[],
  'headers' : Array<http_header>,
}
export interface UserApprovalInfo {
  'status' : ApprovalStatus,
  'principal' : Principal,
}
export interface UserProfile {
  'id' : string,
  'created' : bigint,
  'active' : boolean,
  'isinstructor' : boolean,
  'mobile_phone' : [] | [string],
  'name' : string,
  'email' : string,
  'isroot' : boolean,
  'updated' : bigint,
}
export type UserRole = { 'admin' : null } |
  { 'user' : null } |
  { 'guest' : null };
export interface http_header { 'value' : string, 'name' : string }
export interface http_request_result {
  'status' : bigint,
  'body' : Uint8Array | number[],
  'headers' : Array<http_header>,
}
export interface _SERVICE {
  'admin_createUserProfile' : ActorMethod<[string, UserProfile], undefined>,
  'admin_updateUserProfile' : ActorMethod<
    [string, UserProfile, UserRole],
    undefined
  >,
  'assignCallerUserRole' : ActorMethod<[Principal, UserRole], undefined>,
  'createBooking' : ActorMethod<[string, Booking], undefined>,
  'createCheckoutSession' : ActorMethod<
    [Array<ShoppingItem>, string, string],
    string
  >,
  'createPlayingField' : ActorMethod<[PlayingField], undefined>,
  'createSysRoot' : ActorMethod<[SysRoot], undefined>,
  'createTimeSlot' : ActorMethod<[TimeSlot], undefined>,
  'deleteBooking' : ActorMethod<[string], undefined>,
  'deleteTimeSlot' : ActorMethod<[string], undefined>,
  'deleteUserProfile' : ActorMethod<[Principal], undefined>,
  'dropFileReference' : ActorMethod<[string], undefined>,
  'getAllUserProfiles' : ActorMethod<[], Array<UserProfile>>,
  'getAvailablePlayingFields' : ActorMethod<[], Array<PlayingField>>,
  'getAvailableTimeSlots' : ActorMethod<
    [string, bigint, bigint],
    Array<TimeSlot>
  >,
  'getBookings' : ActorMethod<[], Array<Booking>>,
  'getBookingsByField' : ActorMethod<[string], Array<Booking>>,
  'getBookingsByPaymentStatus' : ActorMethod<[PaymentStatus], Array<Booking>>,
  'getBookingsByState' : ActorMethod<[BookingState], Array<Booking>>,
  'getBookingsByUser' : ActorMethod<[string], Array<Booking>>,
  'getBrevoSettings' : ActorMethod<[], [] | [BrevoSettings]>,
  'getCallerUserProfile' : ActorMethod<[], [] | [UserProfile]>,
  'getCallerUserRole' : ActorMethod<[], UserRole>,
  'getCurrentTime' : ActorMethod<[], bigint>,
  'getFileReference' : ActorMethod<[string], FileReference>,
  'getPlayingFields' : ActorMethod<[], Array<PlayingField>>,
  'getPlayingFieldsBySport' : ActorMethod<[SportKind], Array<PlayingField>>,
  'getStripeSessionStatus' : ActorMethod<[string], StripeSessionStatus>,
  'getSysRoots' : ActorMethod<[], Array<SysRoot>>,
  'getTimeSlots' : ActorMethod<[], Array<TimeSlot>>,
  'getUserProfile' : ActorMethod<[Principal], [] | [UserProfile]>,
  'initializeAccessControl' : ActorMethod<[], undefined>,
  'isCallerAdmin' : ActorMethod<[], boolean>,
  'isCallerApproved' : ActorMethod<[], boolean>,
  'isStripeConfigured' : ActorMethod<[], boolean>,
  'listApprovals' : ActorMethod<[], Array<UserApprovalInfo>>,
  'listFileReferences' : ActorMethod<[], Array<FileReference>>,
  'registerFileReference' : ActorMethod<[string, string], undefined>,
  'requestApproval' : ActorMethod<[], undefined>,
  'saveCallerUserProfile' : ActorMethod<[UserProfile], undefined>,
  'setApproval' : ActorMethod<[Principal, ApprovalStatus], undefined>,
  'setBrevoSettings' : ActorMethod<[BrevoSettings], undefined>,
  'setStripeConfiguration' : ActorMethod<[StripeConfiguration], undefined>,
  'transform' : ActorMethod<[TransformationInput], TransformationOutput>,
  'updateBooking' : ActorMethod<[Booking], undefined>,
  'updateBookingPaymentStatus' : ActorMethod<
    [string, PaymentStatus],
    undefined
  >,
  'updateBookingState' : ActorMethod<[string, BookingState], undefined>,
  'updatePlayingField' : ActorMethod<[PlayingField], undefined>,
  'updateSysRoot' : ActorMethod<[SysRoot], undefined>,
  'updateTimeSlot' : ActorMethod<[TimeSlot], undefined>,
  'updateUserProfile' : ActorMethod<[Principal, UserProfile], undefined>,
}
export declare const idlFactory: IDL.InterfaceFactory;
export declare const init: (args: { IDL: typeof IDL }) => IDL.Type[];
