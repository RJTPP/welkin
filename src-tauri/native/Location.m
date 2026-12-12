#import <CoreLocation/CoreLocation.h>
#import <Foundation/Foundation.h>
#import <IOKit/ps/IOPSKeys.h>
#import <IOKit/ps/IOPowerSources.h>

bool welkin_on_battery(void) {
    CFTypeRef snapshot = IOPSCopyPowerSourcesInfo();
    if (!snapshot) return false;
    CFStringRef power = IOPSGetProvidingPowerSourceType(snapshot);
    bool battery = power && CFEqual(power, CFSTR(kIOPSBatteryPowerValue));
    CFRelease(snapshot);
    return battery;
}

// All manager and delegate work stays on the main run loop. A Tauri blocking
// worker waits on the semaphore without holding up the settings window.
@interface WelkinFix : NSObject <CLLocationManagerDelegate>
@property(nonatomic, strong) CLLocationManager *manager;
@property(nonatomic, strong) dispatch_semaphore_t done;
@property(nonatomic) CLLocationCoordinate2D coordinates;
@property(nonatomic) bool denied;
@property(nonatomic) bool requested;
@end

@implementation WelkinFix
- (void)finish {
    if (!self.manager) return;
    self.manager.delegate = nil;
    [self.manager stopUpdatingLocation];
    self.manager = nil;
    dispatch_semaphore_signal(self.done);
}

- (void)locationManagerDidChangeAuthorization:(CLLocationManager *)manager {
    if (@available(macOS 11, *)) {
        switch (manager.authorizationStatus) {
            case kCLAuthorizationStatusNotDetermined:
                [manager requestWhenInUseAuthorization];
                break;
            case kCLAuthorizationStatusAuthorized:
                if (!self.requested) {
                    self.requested = true;
                    [manager requestLocation];
                }
                break;
            default:
                self.denied = true;
                [self finish];
        }
    }
}

- (void)locationManager:(CLLocationManager *)manager didUpdateLocations:(NSArray<CLLocation *> *)locations {
    CLLocation *fix = locations.lastObject;
    if (fix && fix.horizontalAccuracy >= 0 && CLLocationCoordinate2DIsValid(fix.coordinate)) {
        self.coordinates = fix.coordinate;
    }
    [self finish];
}

- (void)locationManager:(CLLocationManager *)manager didFailWithError:(NSError *)error {
    self.denied = error.code == kCLErrorDenied;
    [self finish];
}
@end

// Output is copied to the caller only after a successful fix. No asynchronous
// block captures the caller's pointers, including on timeout.
int welkin_locate(double *latitude, double *longitude) {
    @autoreleasepool {
        if (![NSBundle.mainBundle objectForInfoDictionaryKey:@"NSLocationWhenInUseUsageDescription"]) {
            return 1;
        }
        WelkinFix *fix = [WelkinFix new];
        fix.done = dispatch_semaphore_create(0);
        fix.coordinates = kCLLocationCoordinate2DInvalid;
        dispatch_async(dispatch_get_main_queue(), ^{
            fix.manager = [CLLocationManager new];
            fix.manager.desiredAccuracy = kCLLocationAccuracyKilometer;
            // The initial authorization status is delivered to this delegate.
            fix.manager.delegate = fix;
        });
        if (dispatch_semaphore_wait(fix.done, dispatch_time(DISPATCH_TIME_NOW, 30 * NSEC_PER_SEC))) {
            dispatch_async(dispatch_get_main_queue(), ^{ [fix finish]; });
            return 3;
        }
        if (fix.denied) return 2;
        if (!CLLocationCoordinate2DIsValid(fix.coordinates)) return 1;
        *latitude = fix.coordinates.latitude;
        *longitude = fix.coordinates.longitude;
        return 0;
    }
}
