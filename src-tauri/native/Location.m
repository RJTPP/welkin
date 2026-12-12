#import <AppKit/AppKit.h>
#import <CoreLocation/CoreLocation.h>

// Only the main thread touches this one-shot request. Settings reads the state
// without waiting on a callback. The native deadline also covers a lost webview.
enum { Found, Unavailable, Denied, TimedOut, Permission, Finding, Restricted };
@interface WelkinFix : NSObject <CLLocationManagerDelegate>
@property(nonatomic, strong) CLLocationManager *manager;
@property(nonatomic) CLLocationCoordinate2D coordinates;
@property(nonatomic) uint32_t token;
@property(nonatomic) int status;
@property(nonatomic) BOOL prompted;
@property(nonatomic, strong) NSDate *deadline;
@end

static WelkinFix *current;
static uint32_t retired;

@implementation WelkinFix
- (void)finish:(int)status {
    self.status = status;
    self.manager.delegate = nil;
    [self.manager stopUpdatingLocation];
    self.manager = nil;
    [NSNotificationCenter.defaultCenter removeObserver:self];
}

- (void)activated:(NSNotification *)note {
    if (self.manager) [self locationManagerDidChangeAuthorization:self.manager];
}

- (void)locationManagerDidChangeAuthorization:(CLLocationManager *)manager {
    if (manager != self.manager) return;
    if (self.deadline.timeIntervalSinceNow <= 0) {
        [self finish:TimedOut];
        return;
    }
    switch (manager.authorizationStatus) {
        case kCLAuthorizationStatusNotDetermined:
            if (!self.prompted && NSApp.isActive) {
                self.prompted = YES;
                [manager requestWhenInUseAuthorization];
            }
            break;
        case kCLAuthorizationStatusAuthorized:
            if (self.status != Finding) {
                self.status = Finding;
                [manager requestLocation];
            }
            break;
        case kCLAuthorizationStatusRestricted:
            [self finish:Restricted];
            break;
        default:
            [self finish:Denied];
    }
}

- (void)locationManager:(CLLocationManager *)manager didUpdateLocations:(NSArray<CLLocation *> *)locations {
    if (manager != self.manager) return;
    CLLocation *fix = locations.lastObject;
    if (fix && fix.horizontalAccuracy >= 0 && CLLocationCoordinate2DIsValid(fix.coordinate)) {
        self.coordinates = fix.coordinate;
        [self finish:Found];
    } else {
        [self finish:Unavailable];
    }
}

- (void)locationManager:(CLLocationManager *)manager didFailWithError:(NSError *)error {
    if (manager == self.manager) [self finish:error.code == kCLErrorDenied ? Denied : Unavailable];
}
@end

static void clearFix(void) {
    [current finish:Unavailable];
    current = nil;
}

// Synchronous Tauri commands on the macOS event loop. Never retain output pointers.
int welkin_location(int action, uint32_t token, double *lat, double *lon) {
    if (!NSThread.isMainThread) {
        __block int result;
        dispatch_sync(dispatch_get_main_queue(), ^{
            result = welkin_location(action, token, lat, lon);
        });
        return result;
    }
    // Reject delayed starts even if cancellation reached us first.

    if (action >= 2) {
        retired = MAX(retired, token);
        if (current.token <= token) clearFix();
        return Unavailable;
    }
    if (action == 0) {
        if (token <= retired) return Unavailable;
        retired = token;
        clearFix();
        if (![NSBundle.mainBundle objectForInfoDictionaryKey:@"NSLocationWhenInUseUsageDescription"])
            return Unavailable;
        current = [WelkinFix new];
        current.deadline = [NSDate dateWithTimeIntervalSinceNow:30];
        current.status = Permission;
        current.token = token;
        current.manager = [CLLocationManager new];
        current.manager.desiredAccuracy = kCLLocationAccuracyKilometer;
        current.manager.delegate = current;
        [NSNotificationCenter.defaultCenter addObserver:current selector:@selector(activated:)
            name:NSApplicationDidBecomeActiveNotification object:NSApp];
        if (!NSApp.isActive) {
            if (@available(macOS 14, *)) [NSApp activate];
            else [NSApp activateIgnoringOtherApps:YES];
        }
        if (current.manager) [current locationManagerDidChangeAuthorization:current.manager];
        __weak WelkinFix *attempt = current;
        dispatch_after(dispatch_walltime(NULL, 30 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            if (attempt && current == attempt) {
                current.coordinates = kCLLocationCoordinate2DInvalid;
                [current finish:TimedOut];
            }
        });
    }
    if (!current || current.token != token) return Unavailable;
    int status = current.status;
    if (status == Found) {
        *lat = current.coordinates.latitude;
        *lon = current.coordinates.longitude;
    }
    if (status != Permission && status != Finding) clearFix();
    return status;
}
