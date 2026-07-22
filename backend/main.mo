import AccessControl "authorization/access-control";
import BlobStorage "blob-storage/Mixin";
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
import UserApproval "user-approval/approval";
import Array "mo:base/Array";



actor {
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
    is_pickleball : Bool;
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
    mobile_phone : ?Text;
    thumbnail_image : ?Text;
    profile_color : ?Text;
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
    earliest_possible_booking_start_time : Text;
    latest_possible_booking_start_time : Text;
    supports_pickleball : Bool;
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
    booking_email : ?Text;
    enable_whatsapp_notifications : ?Bool;
    whatsapp_phone_number : ?Text;
  };

  let accessControlState = AccessControl.initState();
  let approvalState = UserApproval.initState(accessControlState);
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
  var admin_controllers : [Text] = [
    "atewe-etgil-mre73-twlmx-z2o2f-goui6-glmiq-qulqx-osud5-xdxsn-aqe",
    "gfd5w-iksaw-xr3aq-jij26-nwcfb-rvpze-rdxzq-sucdq-pm543-eg6jp-jqe",
  ];

  func trimText(text : Text) : Text {
    let trimmed = Text.replace(Text.replace(text, #text(" "), ""), #text("\t"), "");
    trimmed;
  };

  func isAdminController(callerPrincipalText : Text) : Bool {
    let trimmedCaller = trimText(callerPrincipalText);

    let isInAdminControllers = List.some<Text>(
      List.fromArray(admin_controllers),
      func(adminController) {
        let trimmedAdmin = trimText(adminController);
        trimmedCaller == trimmedAdmin;
      },
    );

    if (isInAdminControllers) {
      return true;
    };

    let callerPrincipal = Principal.fromText(callerPrincipalText);
    if (AccessControl.isAdmin(accessControlState, callerPrincipal)) {
      return true;
    };

    switch (principalMap.get(userProfiles, callerPrincipal)) {
      case (?profile) {
        if (profile.isroot) {
          return true;
        };
      };
      case null {};
    };

    false;
  };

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

  public shared ({ caller }) func admin_updateUserProfile(userPrincipalTex : Text, profile : UserProfile, newUserRole : AccessControl.UserRole) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can update user profiles. Caller: " # callerPrincipalText);
    };

    let userPrincipal = Principal.fromText(userPrincipalTex);
    userProfiles := principalMap.put(userProfiles, userPrincipal, profile);

    accessControlState.userRoles := principalMap.put(accessControlState.userRoles, userPrincipal, newUserRole);
  };

  public shared ({ caller }) func admin_createUserProfile(userPrincipalTex : Text, profile : UserProfile) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can create user profiles. Caller: " # callerPrincipalText);
    };

    let userPrincipal = Principal.fromText(userPrincipalTex);
    userProfiles := principalMap.put(userProfiles, userPrincipal, profile);
  };

  public query func getSysRoots() : async [SysRoot] {
    Iter.toArray(textMap.vals(sysRoots));
  };

  public shared ({ caller }) func admin_createSysRoot(sysRoot : SysRoot) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can create sys roots. Caller: " # callerPrincipalText);
    };
    sysRoots := textMap.put(sysRoots, sysRoot.id, sysRoot);
  };

  public shared ({ caller }) func admin_updateSysRoot(sysRoot : SysRoot) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can update sys roots. Caller: " # callerPrincipalText);
    };
    sysRoots := textMap.put(sysRoots, sysRoot.id, sysRoot);
  };

  public query func getBookings() : async [Booking] {
    let allBookings = Iter.toArray(textMap.vals(bookings));
    Debug.print("All bookings: " # debug_show (allBookings));
    allBookings;
  };

  public shared ({ caller }) func createBooking(timeslotId : Text, booking : Booking) : async () {
    switch (principalMap.get(userProfiles, caller)) {
      case null {
        Debug.trap("User profile not found for caller: " # Principal.toText(caller));
      };
      case (?profile) {
        if (not profile.active) {
          Debug.trap("Inactive users cannot create bookings");
        };

        switch (textMap.get(timeSlots, timeslotId)) {
          case null {
            Debug.trap("Time slot not found for id: " # timeslotId);
          };
          case (?slot) {
            switch (slot.booking_id) {
              case null {
                let updatedSlot = { slot with booking_id = ?booking.id };
                timeSlots := textMap.put(timeSlots, slot.id, updatedSlot);

                let finalBooking = switch (booking.game) {
                  case (#training) {
                    switch (booking.participants.size()) {
                      case (0) {
                        booking;
                      };
                      case (_) {
                        let trainer = booking.participants[0];
                        if (not List.some<Principal>(List.fromArray(booking.participants), func(p) { p == trainer })) {
                          { booking with participants = Array.append(booking.participants, [trainer]) };
                        } else {
                          booking;
                        };
                      };
                    };
                  };
                  case (_) {
                    booking;
                  };
                };

                bookings := textMap.put(bookings, finalBooking.id, finalBooking);
                ignore sendBookingNotification(finalBooking, "en");
              };
              case (?existingBookingId) {
                Debug.trap("Time slot already booked with booking id: " # existingBookingId);
              };
            };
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

  public shared ({ caller }) func admin_deleteBooking(bookingId : Text) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can delete bookings. Caller: " # callerPrincipalText);
    };

    switch (textMap.get(bookings, bookingId)) {
      case null {
        Debug.trap("Booking not found");
      };
      case (?booking) {
        bookings := textMap.delete(bookings, bookingId);

        let updatedTimeSlots = textMap.map<TimeSlot, TimeSlot>(
          timeSlots,
          func(_id, slot) {
            switch (slot.booking_id) {
              case null { slot };
              case (?id) {
                if (id == bookingId) {
                  { slot with booking_id = null };
                } else {
                  slot;
                };
              };
            };
          },
        );
        timeSlots := updatedTimeSlots;

        ignore sendBookingNotification(booking, "en");
      };
    };
  };

  public query func getPlayingFields() : async [PlayingField] {
    Iter.toArray(textMap.vals(playingFields));
  };

  public shared ({ caller }) func admin_createPlayingField(field : PlayingField) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can create playing fields. Caller: " # callerPrincipalText);
    };
    playingFields := textMap.put(playingFields, field.id, field);
  };

  public shared ({ caller }) func admin_updatePlayingField(field : PlayingField) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can update playing fields. Caller: " # callerPrincipalText);
    };
    playingFields := textMap.put(playingFields, field.id, field);
  };

  public query func getTimeSlots() : async [TimeSlot] {
    Iter.toArray(textMap.vals(timeSlots));
  };

  public shared ({ caller }) func admin_createTimeSlot(slot : TimeSlot) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can create time slots. Caller: " # callerPrincipalText);
    };
    timeSlots := textMap.put(timeSlots, slot.id, slot);
  };

  public shared ({ caller }) func updateTimeSlot(slot : TimeSlot) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only authenticated users can update time slots");
    };
    timeSlots := textMap.put(timeSlots, slot.id, slot);
  };

  public shared ({ caller }) func admin_deleteTimeSlot(timeSlotId : Text) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can delete time slots. Caller: " # callerPrincipalText);
    };

    switch (textMap.get(timeSlots, timeSlotId)) {
      case null {
        Debug.trap("Time slot not found");
      };
      case (?slot) {
        switch (slot.booking_id) {
          case null {
            timeSlots := textMap.delete(timeSlots, timeSlotId);
          };
          case (?_bookingId) {
            Debug.trap("Cannot delete time slot with existing booking");
          };
        };
      };
    };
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

  public shared ({ caller }) func admin_updateUserProfileDirect(user : Principal, profile : UserProfile) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can update user profiles. Caller: " # callerPrincipalText);
    };
    userProfiles := principalMap.put(userProfiles, user, profile);
  };

  public shared ({ caller }) func admin_deleteUserProfile(user : Principal) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can delete user profiles. Caller: " # callerPrincipalText);
    };

    switch (principalMap.get(userProfiles, user)) {
      case null {
        Debug.trap("User profile not found");
      };
      case (?profile) {
        if (profile.isroot) {
          Debug.trap("Cannot delete admin user profiles");
        };
        userProfiles := principalMap.delete(userProfiles, user);
      };
    };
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

  public shared ({ caller }) func admin_setBrevoSettings(settings : BrevoSettings) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can set Brevo settings. Caller: " # callerPrincipalText);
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
                full_phone_number = switch (profile.mobile_phone) {
                  case null { "0034615558692" };
                  case (?phone) { phone };
                };
              };
            };
          };
        },
      )
    );

    let toJsonArray = "[" # Text.join(", ", Iter.map<{ email : Text; name : Text; full_phone_number : Text }, Text>(Iter.fromArray(toArray), func(entry) { "{ \"email\": " # debug_show (entry.email) # ", \"name\": " # debug_show (entry.name) # ", \"full_phone_number\": " # debug_show (entry.full_phone_number) # " }" })) # "]";

    let fromTimeValue = Int.abs(booking.time.start / 1000000);
    let toTimeValue = Int.abs(booking.time.end / 1000000);

    let sanitizedMessage = Text.replace(booking.message, #text("\n"), "\\n");

    let bookingEmailJson = switch (brevoConfig.booking_email) {
      case null { "null" };
      case (?email) { debug_show (email) };
    };

    let enableWhatsappJson = switch (brevoConfig.enable_whatsapp_notifications) {
      case null { "null" };
      case (?enabled) { debug_show (enabled) };
    };

    let whatsappPhoneJson = switch (brevoConfig.whatsapp_phone_number) {
      case null { "null" };
      case (?number) { debug_show (number) };
    };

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
      \"message\": " # debug_show (sanitizedMessage) # ",
      \"booking_email\": " # bookingEmailJson # ",
      \"enable_whatsapp_notifications\": " # enableWhatsappJson # ",
      \"whatsapp_phone_number\": " # whatsappPhoneJson # "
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

  public query ({ caller }) func isCallerApproved() : async Bool {
    AccessControl.hasPermission(accessControlState, caller, #admin) or UserApproval.isApproved(approvalState, caller);
  };

  public shared ({ caller }) func requestApproval() : async () {
    UserApproval.requestApproval(approvalState, caller);
  };

  public shared ({ caller }) func setApproval(user : Principal, status : UserApproval.ApprovalStatus) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can set approval");
    };
    UserApproval.setApproval(approvalState, user, status);
  };

  public query ({ caller }) func listApprovals() : async [UserApproval.UserApprovalInfo] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can list approvals");
    };
    UserApproval.listApprovals(approvalState);
  };

  public query ({ caller }) func admin_getAllUserProfiles() : async {
    profiles : [UserProfile];
    roles : [(Text, AccessControl.UserRole)];
  } {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can access all user profiles. Caller: " # callerPrincipalText);
    };

    let profiles = Iter.toArray(principalMap.vals(userProfiles));
    let roles = Iter.toArray(
      Iter.map<(Principal, AccessControl.UserRole), (Text, AccessControl.UserRole)>(
        principalMap.entries(accessControlState.userRoles),
        func((principal, role)) { (Principal.toText(principal), role) },
      )
    );

    {
      profiles;
      roles;
    };
  };

  public shared ({ caller }) func admin_updateUserAccess(userPrincipalText : Text, newRole : AccessControl.UserRole) : async () {
    let callerPrincipalText = Principal.toText(caller);
    if (not isAdminController(callerPrincipalText)) {
      Debug.trap("Unauthorized: Only admin controllers can update user access. Caller: " # callerPrincipalText);
    };

    let userPrincipal = Principal.fromText(userPrincipalText);
    accessControlState.userRoles := principalMap.put(accessControlState.userRoles, userPrincipal, newRole);
  };

  include BlobStorage(registry);
};

