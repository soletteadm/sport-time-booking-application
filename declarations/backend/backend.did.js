export const idlFactory = ({ IDL }) => {
  const UserProfile = IDL.Record({
    'id' : IDL.Text,
    'created' : IDL.Int,
    'active' : IDL.Bool,
    'isinstructor' : IDL.Bool,
    'mobile_phone' : IDL.Opt(IDL.Text),
    'name' : IDL.Text,
    'email' : IDL.Text,
    'isroot' : IDL.Bool,
    'updated' : IDL.Int,
  });
  const UserRole = IDL.Variant({
    'admin' : IDL.Null,
    'user' : IDL.Null,
    'guest' : IDL.Null,
  });
  const GameKind = IDL.Variant({
    'match' : IDL.Null,
    'other' : IDL.Text,
    'training' : IDL.Null,
  });
  const TimeSlotRange = IDL.Record({ 'end' : IDL.Int, 'start' : IDL.Int });
  const SportKind = IDL.Variant({
    'other' : IDL.Text,
    'squash' : IDL.Null,
    'tableTennis' : IDL.Null,
    'padel' : IDL.Null,
    'tennis' : IDL.Null,
    'badminton' : IDL.Null,
  });
  const BookingState = IDL.Variant({
    'cancelled' : IDL.Null,
    'pending' : IDL.Null,
    'completed' : IDL.Null,
    'confirmed' : IDL.Null,
  });
  const PaymentStatus = IDL.Variant({
    'paid' : IDL.Null,
    'refunded' : IDL.Null,
    'cardpaid' : IDL.Null,
    'unpaid' : IDL.Null,
  });
  const Money = IDL.Record({ 'currency' : IDL.Text, 'amount' : IDL.Float64 });
  const Booking = IDL.Record({
    'id' : IDL.Text,
    'field' : IDL.Text,
    'created' : IDL.Int,
    'participants' : IDL.Vec(IDL.Principal),
    'game' : GameKind,
    'time' : TimeSlotRange,
    'user' : IDL.Text,
    'sport' : SportKind,
    'updatedBy' : IDL.Principal,
    'state' : BookingState,
    'message' : IDL.Text,
    'updated' : IDL.Int,
    'status_pay' : PaymentStatus,
    'price' : Money,
  });
  const ShoppingItem = IDL.Record({
    'productName' : IDL.Text,
    'currency' : IDL.Text,
    'quantity' : IDL.Nat,
    'priceInCents' : IDL.Nat,
    'productDescription' : IDL.Text,
  });
  const PlayingField = IDL.Record({
    'id' : IDL.Text,
    'created' : IDL.Int,
    'default_match_price' : Money,
    'name' : IDL.Text,
    'default_training_price' : Money,
    'available' : IDL.Bool,
    'sport' : SportKind,
    'updated' : IDL.Int,
    'image' : IDL.Opt(IDL.Text),
    'location' : IDL.Text,
    'latest_possible_booking_start_time' : IDL.Text,
    'earliest_possible_booking_start_time' : IDL.Text,
  });
  const SysRoot = IDL.Record({
    'id' : IDL.Text,
    'created' : IDL.Int,
    'name' : IDL.Text,
    'isroot' : IDL.Bool,
    'updated' : IDL.Int,
  });
  const TimeSlot = IDL.Record({
    'id' : IDL.Text,
    'field' : IDL.Text,
    'created' : IDL.Int,
    'available' : IDL.Bool,
    'updated' : IDL.Int,
    'added_fee' : Money,
    'added_match_discount' : Money,
    'added_training_discount' : Money,
    'booking_id' : IDL.Opt(IDL.Text),
    'range' : TimeSlotRange,
  });
  const BrevoSettings = IDL.Record({
    'api_key_header' : IDL.Text,
    'enable_email_booking_creation' : IDL.Bool,
    'whatsapp_phone_number' : IDL.Opt(IDL.Text),
    'hostname' : IDL.Text,
    'enable_sms_booking_changed' : IDL.Bool,
    'enable_sms_booking_creation' : IDL.Bool,
    'template_id' : IDL.Text,
    'api_endpoint' : IDL.Text,
    'enable_email_booking_changed' : IDL.Bool,
    'booking_email' : IDL.Opt(IDL.Text),
    'enable_whatsapp_notifications' : IDL.Opt(IDL.Bool),
    'api_key_value' : IDL.Text,
  });
  const FileReference = IDL.Record({ 'hash' : IDL.Text, 'path' : IDL.Text });
  const StripeSessionStatus = IDL.Variant({
    'completed' : IDL.Record({
      'userPrincipal' : IDL.Opt(IDL.Text),
      'response' : IDL.Text,
    }),
    'failed' : IDL.Record({ 'error' : IDL.Text }),
  });
  const ApprovalStatus = IDL.Variant({
    'pending' : IDL.Null,
    'approved' : IDL.Null,
    'rejected' : IDL.Null,
  });
  const UserApprovalInfo = IDL.Record({
    'status' : ApprovalStatus,
    'principal' : IDL.Principal,
  });
  const StripeConfiguration = IDL.Record({
    'allowedCountries' : IDL.Vec(IDL.Text),
    'secretKey' : IDL.Text,
  });
  const http_header = IDL.Record({ 'value' : IDL.Text, 'name' : IDL.Text });
  const http_request_result = IDL.Record({
    'status' : IDL.Nat,
    'body' : IDL.Vec(IDL.Nat8),
    'headers' : IDL.Vec(http_header),
  });
  const TransformationInput = IDL.Record({
    'context' : IDL.Vec(IDL.Nat8),
    'response' : http_request_result,
  });
  const TransformationOutput = IDL.Record({
    'status' : IDL.Nat,
    'body' : IDL.Vec(IDL.Nat8),
    'headers' : IDL.Vec(http_header),
  });
  return IDL.Service({
    'admin_createUserProfile' : IDL.Func([IDL.Text, UserProfile], [], []),
    'admin_updateUserProfile' : IDL.Func(
        [IDL.Text, UserProfile, UserRole],
        [],
        [],
      ),
    'assignCallerUserRole' : IDL.Func([IDL.Principal, UserRole], [], []),
    'createBooking' : IDL.Func([IDL.Text, Booking], [], []),
    'createCheckoutSession' : IDL.Func(
        [IDL.Vec(ShoppingItem), IDL.Text, IDL.Text],
        [IDL.Text],
        [],
      ),
    'createPlayingField' : IDL.Func([PlayingField], [], []),
    'createSysRoot' : IDL.Func([SysRoot], [], []),
    'createTimeSlot' : IDL.Func([TimeSlot], [], []),
    'deleteBooking' : IDL.Func([IDL.Text], [], []),
    'deleteTimeSlot' : IDL.Func([IDL.Text], [], []),
    'deleteUserProfile' : IDL.Func([IDL.Principal], [], []),
    'dropFileReference' : IDL.Func([IDL.Text], [], []),
    'getAllUserProfiles' : IDL.Func([], [IDL.Vec(UserProfile)], ['query']),
    'getAvailablePlayingFields' : IDL.Func(
        [],
        [IDL.Vec(PlayingField)],
        ['query'],
      ),
    'getAvailableTimeSlots' : IDL.Func(
        [IDL.Text, IDL.Int, IDL.Int],
        [IDL.Vec(TimeSlot)],
        ['query'],
      ),
    'getBookings' : IDL.Func([], [IDL.Vec(Booking)], ['query']),
    'getBookingsByField' : IDL.Func([IDL.Text], [IDL.Vec(Booking)], ['query']),
    'getBookingsByPaymentStatus' : IDL.Func(
        [PaymentStatus],
        [IDL.Vec(Booking)],
        ['query'],
      ),
    'getBookingsByState' : IDL.Func(
        [BookingState],
        [IDL.Vec(Booking)],
        ['query'],
      ),
    'getBookingsByUser' : IDL.Func([IDL.Text], [IDL.Vec(Booking)], ['query']),
    'getBrevoSettings' : IDL.Func([], [IDL.Opt(BrevoSettings)], ['query']),
    'getCallerUserProfile' : IDL.Func([], [IDL.Opt(UserProfile)], ['query']),
    'getCallerUserRole' : IDL.Func([], [UserRole], ['query']),
    'getCurrentTime' : IDL.Func([], [IDL.Int], ['query']),
    'getFileReference' : IDL.Func([IDL.Text], [FileReference], ['query']),
    'getPlayingFields' : IDL.Func([], [IDL.Vec(PlayingField)], ['query']),
    'getPlayingFieldsBySport' : IDL.Func(
        [SportKind],
        [IDL.Vec(PlayingField)],
        ['query'],
      ),
    'getStripeSessionStatus' : IDL.Func([IDL.Text], [StripeSessionStatus], []),
    'getSysRoots' : IDL.Func([], [IDL.Vec(SysRoot)], ['query']),
    'getTimeSlots' : IDL.Func([], [IDL.Vec(TimeSlot)], ['query']),
    'getUserProfile' : IDL.Func(
        [IDL.Principal],
        [IDL.Opt(UserProfile)],
        ['query'],
      ),
    'initializeAccessControl' : IDL.Func([], [], []),
    'isCallerAdmin' : IDL.Func([], [IDL.Bool], ['query']),
    'isCallerApproved' : IDL.Func([], [IDL.Bool], ['query']),
    'isStripeConfigured' : IDL.Func([], [IDL.Bool], ['query']),
    'listApprovals' : IDL.Func([], [IDL.Vec(UserApprovalInfo)], ['query']),
    'listFileReferences' : IDL.Func([], [IDL.Vec(FileReference)], ['query']),
    'registerFileReference' : IDL.Func([IDL.Text, IDL.Text], [], []),
    'requestApproval' : IDL.Func([], [], []),
    'saveCallerUserProfile' : IDL.Func([UserProfile], [], []),
    'setApproval' : IDL.Func([IDL.Principal, ApprovalStatus], [], []),
    'setBrevoSettings' : IDL.Func([BrevoSettings], [], []),
    'setStripeConfiguration' : IDL.Func([StripeConfiguration], [], []),
    'transform' : IDL.Func(
        [TransformationInput],
        [TransformationOutput],
        ['query'],
      ),
    'updateBooking' : IDL.Func([Booking], [], []),
    'updateBookingPaymentStatus' : IDL.Func([IDL.Text, PaymentStatus], [], []),
    'updateBookingState' : IDL.Func([IDL.Text, BookingState], [], []),
    'updatePlayingField' : IDL.Func([PlayingField], [], []),
    'updateSysRoot' : IDL.Func([SysRoot], [], []),
    'updateTimeSlot' : IDL.Func([TimeSlot], [], []),
    'updateUserProfile' : IDL.Func([IDL.Principal, UserProfile], [], []),
  });
};
export const init = ({ IDL }) => { return []; };
