import Cycles "mo:base/ExperimentalCycles";
import Nat "mo:base/Nat";
import AccessControl "authorization/access-control";
import Registry "blob-storage/registry";
import Stripe "stripe/stripe";
import OutCall "http-outcalls/outcall";
import Principal "mo:base/Principal";
import OrderedMap "mo:base/OrderedMap";
import Iter "mo:base/Iter";
import Debug "mo:base/Debug";
import Text "mo:base/Text";
import Time "mo:base/Time";
import List "mo:base/List";
import Int "mo:base/Int";

actor Main {
  public type BookingState = {
    #pending;
    #confirmed;
    #cancelled;
    #completed;
  };

  public type PaymentStatus = {
    #unpaid;
    #paid;
    #cardpaid;
    #refunded;
  };

  public type SportKind = {
    #tennis;
    #padel;
    #badminton;
    #squash;
    #tableTennis;
    #other : Text;
  };

  public type TimeSlotRange = {
    start : Int;
    end : Int;
  };

  public type GameKind = {
    #training;
    #match;
    #other : Text;
  };

  public type Money = {
    amount : Float;
    currency : Text;
  };

  public type SysRoot = {
    id : Text;
    name : Text;
    isroot : Bool;
    created : Int;
    updated : Int;
  };

  public type Booking = {
    id : Text;
    user : Text;
    field : Text;
    sport : SportKind;
    game : GameKind;
    time : TimeSlotRange;
    state : BookingState;
    status_pay : PaymentStatus;
    price : Money;
    created : Int;
    updated : Int;
    updatedBy : Principal;
    participants : [Principal];
    message : Text;
  };

  public type UserProfile = {
    id : Text;
    name : Text;
    email : Text;
    isroot : Bool;
    isinstructor : Bool;
    active : Bool;
    created : Int;
    updated : Int;
  };

  public type PlayingField = {
    id : Text;
    name : Text;
    sport : SportKind;
    location : Text;
    image : ?Text;
    default_match_price : Money;
    default_training_price : Money;
    available : Bool;
    created : Int;
    updated : Int;
  };

  public type TimeSlot = {
    id : Text;
    field : Text;
    range : TimeSlotRange;
    available : Bool;
    booking_id : ?Text;
    added_match_discount : Money;
    added_training_discount : Money;
    added_fee : Money;
    created : Int;
    updated : Int;
  };

  public type BrevoSettings = {
    api_endpoint : Text;
    hostname : Text;
    api_key_header : Text;
    api_key_value : Text;
    template_id : Text;
    enable_sms_booking_creation : Bool;
    enable_email_booking_creation : Bool;
    enable_email_booking_changed : Bool;
    enable_sms_booking_changed : Bool;
  };

  let accessControlState = AccessControl.initState();
  let registry = Registry.new();
  transient let textMap = OrderedMap.Make<Text>(Text.compare);
  transient let principalMap = OrderedMap.Make<Principal>(Principal.compare);

  var sysRoots = textMap.empty<SysRoot>();
  var bookings = textMap.empty<Booking>();
  var userProfiles = principalMap.empty<UserProfile>();
  var playingFields = textMap.empty<PlayingField>();
  var timeSlots = textMap.empty<TimeSlot>();
  var stripeConfig : ?Stripe.StripeConfiguration = null;
  var brevoSettings : ?BrevoSettings = null;

  public shared ({ caller }) func initializeAccessControl() : async () {
    AccessControl.initialize(accessControlState, caller);
  };

  public query ({ caller }) func getCallerUserRole() : async AccessControl.UserRole {
    AccessControl.getUserRole(accessControlState, caller);
  };

  public shared ({ caller }) func assignCallerUserRole(user : Principal, role : AccessControl.UserRole) : async () {
    AccessControl.assignRole(accessControlState, caller, user, role);
  };

  public query ({ caller }) func isCallerAdmin() : async Bool {
    AccessControl.isAdmin(accessControlState, caller);
  };

  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    principalMap.get(userProfiles, caller);
  };

  public query func getUserProfile(user : Principal) : async ?UserProfile {
    principalMap.get(userProfiles, user);
  };

  public shared ({ caller }) func saveCallerUserProfile(profile : UserProfile) : async () {
    userProfiles := principalMap.put(userProfiles, caller, profile);
  };

  public query func getSysRoots() : async [SysRoot] {
    Iter.toArray(textMap.vals(sysRoots));
  };

  public shared ({ caller }) func createSysRoot(sysRoot : SysRoot) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can create sys roots");
    };
    sysRoots := textMap.put(sysRoots, sysRoot.id, sysRoot);
  };

  public shared ({ caller }) func updateSysRoot(sysRoot : SysRoot) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can update sys roots");
    };
    sysRoots := textMap.put(sysRoots, sysRoot.id, sysRoot);
  };

  public query func getBookings() : async [Booking] {
    let allBookings = Iter.toArray(textMap.vals(bookings));
    Debug.print("All bookings: " # debug_show (allBookings));
    allBookings;
  };

  public shared func createBooking(timeslotId : Text, booking : Booking) : async () {
    switch (textMap.get(timeSlots, timeslotId)) {
      case null {
        Debug.trap("Time slot not found for id: " # timeslotId);
      };
      case (?slot) {
        switch (slot.booking_id) {
          case null {
            let updatedSlot = { slot with booking_id = ?booking.id };
            timeSlots := textMap.put(timeSlots, slot.id, updatedSlot);
            bookings := textMap.put(bookings, booking.id, booking);
            ignore sendBookingNotification(booking, "en");
          };
          case (?existingBookingId) {
            Debug.trap("Time slot already booked with booking id: " # existingBookingId);
          };
        };
      };
    };
  };

  public shared ({ caller }) func updateBooking(booking : Booking) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can update bookings");
    };
    bookings := textMap.put(bookings, booking.id, booking);
    ignore sendBookingNotification(booking, "en");
  };

  public shared ({ caller }) func updateBookingPaymentStatus(bookingId : Text, newStatus : PaymentStatus) : async () {
    switch (textMap.get(bookings, bookingId)) {
      case null {
        Debug.trap("Booking not found");
      };
      case (?booking) {
        let bookingOwner = booking.user;
        let isOwner = Principal.toText(caller) == bookingOwner;
        let isAdmin = AccessControl.isAdmin(accessControlState, caller);

        if (not (isOwner or isAdmin)) {
          Debug.trap("Unauthorized: Only the booking owner or an admin can update the payment status");
        };

        let updatedBooking = { booking with status_pay = newStatus; updatedBy = caller };
        bookings := textMap.put(bookings, bookingId, updatedBooking);
        Debug.print("Updated booking payment status: " # debug_show (updatedBooking));
        ignore sendBookingNotification(updatedBooking, "en");
      };
    };
  };

  public shared ({ caller }) func updateBookingState(bookingId : Text, newState : BookingState) : async () {
    switch (textMap.get(bookings, bookingId)) {
      case null {
        Debug.trap("Booking not found");
      };
      case (?booking) {
        let isAdmin = AccessControl.isAdmin(accessControlState, caller);

        if (not isAdmin) {
          Debug.trap("Unauthorized: Only admins can update the booking state");
        };

        let updatedBooking = { booking with state = newState; updatedBy = caller };
        bookings := textMap.put(bookings, bookingId, updatedBooking);
        Debug.print("Updated booking state: " # debug_show (updatedBooking));
        ignore sendBookingNotification(updatedBooking, "en");
      };
    };
  };

  public shared ({ caller }) func deleteBooking(bookingId : Text) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can delete bookings");
    };

    switch (textMap.get(bookings, bookingId)) {
      case null {
        Debug.trap("Booking not found");
      };
      case (?booking) {
        bookings := textMap.delete(bookings, bookingId);

        
        switch (textMap.get(timeSlots, bookingId)) {
          case null {
            Debug.print("Time slot not found for booking id: " # bookingId);
          };
          case (?slot) {
            let updatedSlot = { slot with booking_id = null };
            timeSlots := textMap.put(timeSlots, slot.id, updatedSlot);
          };
        };

        ignore sendBookingNotification(booking, "en");
      };
    };
  };

  public query func getPlayingFields() : async [PlayingField] {
    Iter.toArray(textMap.vals(playingFields));
  };

  public shared ({ caller }) func createPlayingField(field : PlayingField) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can create playing fields");
    };
    playingFields := textMap.put(playingFields, field.id, field);
  };

  public shared ({ caller }) func updatePlayingField(field : PlayingField) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can update playing fields");
    };
    playingFields := textMap.put(playingFields, field.id, field);
  };

  public query func getTimeSlots() : async [TimeSlot] {
    Iter.toArray(textMap.vals(timeSlots));
  };

  public shared ({ caller }) func createTimeSlot(slot : TimeSlot) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can create time slots");
    };
    timeSlots := textMap.put(timeSlots, slot.id, slot);
  };

  public shared ({ caller }) func updateTimeSlot(slot : TimeSlot) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only authenticated users can update time slots");
    };
    timeSlots := textMap.put(timeSlots, slot.id, slot);
  };

  public shared ({ caller }) func registerFileReference(path : Text, hash : Text) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can register file references");
    };
    Registry.add(registry, path, hash);
  };

  public query ({ caller }) func getFileReference(path : Text) : async Registry.FileReference {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can get file references");
    };
    Registry.get(registry, path);
  };

  public query ({ caller }) func listFileReferences() : async [Registry.FileReference] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can list file references");
    };
    Registry.list(registry);
  };

  public shared ({ caller }) func dropFileReference(path : Text) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only users can drop file references");
    };
    Registry.remove(registry, path);
  };

  public query func isStripeConfigured() : async Bool {
    stripeConfig != null;
  };

  public shared ({ caller }) func setStripeConfiguration(config : Stripe.StripeConfiguration) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can set Stripe configuration");
    };
    stripeConfig := ?config;
  };

  func getStripeConfiguration() : Stripe.StripeConfiguration {
    switch (stripeConfig) {
      case null Debug.trap("Stripe needs to be first configured");
      case (?value) value;
    };
  };

  public func getStripeSessionStatus(sessionId : Text) : async Stripe.StripeSessionStatus {
    let status = await Stripe.getSessionStatus(getStripeConfiguration(), sessionId, transform);
    Debug.print("Stripe session status for " # sessionId # ": " # debug_show (status));
    status;
  };

  public shared ({ caller }) func createCheckoutSession(items : [Stripe.ShoppingItem], successUrl : Text, cancelUrl : Text) : async Text {
    let response = await Stripe.createCheckoutSession(getStripeConfiguration(), caller, items, successUrl, cancelUrl, transform);
    Debug.print("Stripe payment session response: " # response);
    response;
  };

  public query func transform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

  public query func getCurrentTime() : async Int {
    Time.now();
  };

  public query func getAllUserProfiles() : async [UserProfile] {
    Iter.toArray(principalMap.vals(userProfiles));
  };

  public shared ({ caller }) func updateUserProfile(user : Principal, profile : UserProfile) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can update user profiles");
    };
    userProfiles := principalMap.put(userProfiles, user, profile);
  };

  public query func getAvailableTimeSlots(fieldId : Text, startTime : Int, endTime : Int) : async [TimeSlot] {
    let availableSlots = List.filter<TimeSlot>(
      List.fromArray(Iter.toArray(textMap.vals(timeSlots))),
      func(slot : TimeSlot) : Bool {
        slot.field == fieldId and slot.range.start >= startTime and slot.range.end <= endTime and slot.available
      },
    );
    List.toArray(availableSlots);
  };

  public query func getBookingsByUser(userId : Text) : async [Booking] {
    let userBookings = List.filter<Booking>(
      List.fromArray(Iter.toArray(textMap.vals(bookings))),
      func(booking : Booking) : Bool {
        booking.user == userId;
      },
    );
    Debug.print("Bookings for user " # userId # ": " # debug_show (List.toArray(userBookings)));
    List.toArray(userBookings);
  };

  public query func getBookingsByField(fieldId : Text) : async [Booking] {
    let fieldBookings = List.filter<Booking>(
      List.fromArray(Iter.toArray(textMap.vals(bookings))),
      func(booking : Booking) : Bool {
        booking.field == fieldId;
      },
    );
    List.toArray(fieldBookings);
  };

  public query func getBookingsByState(state : BookingState) : async [Booking] {
    let stateBookings = List.filter<Booking>(
      List.fromArray(Iter.toArray(textMap.vals(bookings))),
      func(booking : Booking) : Bool {
        booking.state == state;
      },
    );
    List.toArray(stateBookings);
  };

  public query func getBookingsByPaymentStatus(status : PaymentStatus) : async [Booking] {
    let paymentBookings = List.filter<Booking>(
      List.fromArray(Iter.toArray(textMap.vals(bookings))),
      func(booking : Booking) : Bool {
        booking.status_pay == status;
      },
    );
    Debug.print("Bookings with payment status " # debug_show (status) # ": " # debug_show (List.toArray(paymentBookings)));
    List.toArray(paymentBookings);
  };

  public query func getPlayingFieldsBySport(sport : SportKind) : async [PlayingField] {
    let sportFields = List.filter<PlayingField>(
      List.fromArray(Iter.toArray(textMap.vals(playingFields))),
      func(field : PlayingField) : Bool {
        field.sport == sport;
      },
    );
    List.toArray(sportFields);
  };

  public query func getAvailablePlayingFields() : async [PlayingField] {
    let availableFields = List.filter<PlayingField>(
      List.fromArray(Iter.toArray(textMap.vals(playingFields))),
      func(field : PlayingField) : Bool {
        field.available;
      },
    );
    List.toArray(availableFields);
  };

  public query func getBrevoSettings() : async ?BrevoSettings {
    brevoSettings;
  };

  public shared ({ caller }) func setBrevoSettings(settings : BrevoSettings) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can set Brevo settings");
    };
    brevoSettings := ?settings;
  };

  func sendBookingNotification(booking : Booking, language_id : Text) : async () {
    let brevoConfig = switch (brevoSettings) {
      case null {
        Debug.trap("Brevo settings not configured");
      };
      case (?settings) {
        settings;
      };
    };

    let userPrincipal = Principal.fromText(booking.user);
    let userProfile = principalMap.get(userProfiles, userPrincipal);

    let participantsList = List.fromArray(booking.participants);
    let participantsWithUser = switch (userProfile) {
      case null {
        participantsList;
      };
      case (?profile) {
        if (not List.some<Principal>(participantsList, func(p) { p == userPrincipal })) {
          List.push(userPrincipal, participantsList);
        } else {
          participantsList;
        };
      };
    };

    let toArray = List.toArray(
      List.map<Principal, { email : Text; name : Text; full_phone_number : Text }>(
        participantsWithUser,
        func(participant : Principal) : { email : Text; name : Text; full_phone_number : Text } {
          switch (principalMap.get(userProfiles, participant)) {
            case null {
              {
                email = "unknown@example.com";
                name = "Unknown";
                full_phone_number = "0000000000";
              };
            };
            case (?profile) {
              {
                email = profile.email;
                name = profile.name;
                full_phone_number = "0034615558692";
              };
            };
          };
        },
      )
    );

    let toJsonArray = "[" # Text.join(", ", Iter.map<{ email : Text; name : Text; full_phone_number : Text }, Text>(Iter.fromArray(toArray), func(entry) { "{ \"email\": " # debug_show (entry.email) # ", \"name\": " # debug_show (entry.name) # ", \"full_phone_number\": " # debug_show (entry.full_phone_number) # " }" })) # "]";

    let fromTimeValue = Int.abs(booking.time.start / 1000000);
    let toTimeValue = Int.abs(booking.time.end / 1000000);

    let params = "{
      \"send_email\": " # debug_show (brevoConfig.enable_email_booking_creation) # ",
      \"send_sms\": " # debug_show (brevoConfig.enable_sms_booking_creation) # ",
      \"language_id\": " # debug_show (language_id) # ",
      \"trainer_name\": " # debug_show (getTrainerName(booking.participants)) # ",
      \"booking_id\": " # debug_show (booking.id) # ",
      \"booker_name\": " # debug_show (getBookerName(booking.user)) # ",
      \"playing_field_code\": " # debug_show (getPlayingFieldCode(booking.field)) # ",
      \"playing_field_name\": " # debug_show (getPlayingFieldName(booking.field)) # ",
      \"sport_kind\": " # debug_show (debug_show (booking.sport)) # ",
      \"game_kind\": " # debug_show (debug_show (booking.game)) # ",
      \"from_time\": " # Int.toText(fromTimeValue) # ",
      \"to_time\": " # Int.toText(toTimeValue) # ",
      \"status\": " # debug_show (debug_show (booking.state)) # ",
      \"status_pay\": " # debug_show (debug_show (booking.status_pay)) # ",
      \"message\": " # debug_show (booking.message) # "
    }";

    let requestBody = "{
      \"templateId\": " # debug_show (brevoConfig.template_id) # ",
      \"to\": " # toJsonArray # ",
      \"params\": " # params # "
    }";

    let apiUrl = brevoConfig.api_endpoint;
    let headers = [
      {
        name = brevoConfig.api_key_header;
        value = brevoConfig.api_key_value;
      },
      {
        name = "Content-Type";
        value = "application/json";
      },
    ];

    let response = await OutCall.httpPostRequest(apiUrl, headers, requestBody, transform);

    Debug.print("Booking notification response: " # response);
  };

  func getPlayingFieldCode(fieldId : Text) : Text {
    switch (textMap.get(playingFields, fieldId)) {
      case null { "Unknown" };
      case (?field) { field.id };
    };
  };

  func getPlayingFieldName(fieldId : Text) : Text {
    switch (textMap.get(playingFields, fieldId)) {
      case null { "Unknown" };
      case (?field) { field.name };
    };
  };

  func getTrainerName(participants : [Principal]) : Text {
    let instructorNames = List.mapFilter<Principal, Text>(
      List.fromArray(participants),
      func(participant : Principal) : ?Text {
        switch (principalMap.get(userProfiles, participant)) {
          case null { null };
          case (?profile) {
            if (profile.isinstructor) {
              ?profile.name;
            } else {
              null;
            };
          };
        };
      },
    );

    let namesArray = List.toArray(instructorNames);
    if (namesArray.size() == 0) {
      return "";
    };

    var result = namesArray[0];
    var i = 1;
    while (i < namesArray.size()) {
      result := result # ", " # namesArray[i];
      i += 1;
    };
    result;
  };

  func getBookerName(userId : Text) : Text {
    switch (principalMap.get(userProfiles, Principal.fromText(userId))) {
      case null { "Unknown" };
      case (?profile) { profile.name };
    };
  };

type __CAFFEINE_STORAGE_RefillInformation = {
    proposed_top_up_amount: ?Nat;
};

type __CAFFEINE_STORAGE_RefillResult = {
    success: ?Bool;
    topped_up_amount: ?Nat;
};

    public shared (msg) func __CAFFEINE_STORAGE_refillCashier(refill_information: ?__CAFFEINE_STORAGE_RefillInformation) : async __CAFFEINE_STORAGE_RefillResult {
    let cashier = Principal.fromText("72ch2-fiaaa-aaaar-qbsvq-cai");
    
    assert (cashier == msg.caller);
    
    let current_balance = Cycles.balance();
    let reserved_cycles : Nat = 400_000_000_000;
    
    let current_free_cycles_count : Nat = Nat.sub(current_balance, reserved_cycles);
    
    let cycles_to_send : Nat = switch (refill_information) {
        case null { current_free_cycles_count };
        case (?info) {
            switch (info.proposed_top_up_amount) {
                case null { current_free_cycles_count };
                case (?proposed) { Nat.min(proposed, current_free_cycles_count) };
            }
        };
    };

    let target_canister = actor(Principal.toText(cashier)) : actor {
        account_top_up_v1 : ({ account : Principal }) -> async ();
    };
    
    let current_principal = Principal.fromActor(Main);
    
    await (with cycles = cycles_to_send) target_canister.account_top_up_v1({ account = current_principal });
    
    return {
        success = ?true;
        topped_up_amount = ?cycles_to_send;
    };
};
    public shared (msg) func __CAFFEINE_STORAGE_blobsToRemove() : async [Text] {
    await Registry.requireAuthorized(registry, msg.caller, "72ch2-fiaaa-aaaar-qbsvq-cai");
    
    Registry.getBlobsToRemove(registry);
};
    public shared (msg) func __CAFFEINE_STORAGE_blobsRemoved(hashes : [Text]) : async Nat {
    await Registry.requireAuthorized(registry, msg.caller, "72ch2-fiaaa-aaaar-qbsvq-cai");
    
    Registry.clearBlobsRemoved(registry, hashes);
};
    public shared (msg) func __CAFFEINE_STORAGE_updateGatewayPrincipals() : async () {
    await Registry.requireAuthorized(registry, msg.caller, "72ch2-fiaaa-aaaar-qbsvq-cai");
    await Registry.updateGatewayPrincipals(registry, "72ch2-fiaaa-aaaar-qbsvq-cai");
};
};

