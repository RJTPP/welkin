#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#import <CoreGraphics/CGEventSource.h>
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

// Ask only for the current session's aggregate inactivity duration. No event
// tap, event details or input history are needed.
double welkin_idle_seconds(void) {
    return CGEventSourceSecondsSinceLastEventType(
        kCGEventSourceStateCombinedSessionState, kCGAnyInputEventType);
}

// Notifications only invalidate the last sample. AppKit, WebKit and the
// workspace can report the same transition in different orders.
static char ambientKey;
typedef void (*NotifyScene)(void *, bool);
typedef void (*ReleaseScene)(void *);

@interface WelkinAmbient : NSObject
@property(nonatomic) void *context;
@property(nonatomic) NotifyScene notify;
@property(nonatomic) ReleaseScene releaseContext;
@end

@implementation WelkinAmbient
- (void)changed:(NSNotification *)note {
    bool clock = ![note.name isEqualToString:NSWindowDidChangeOcclusionStateNotification];
    // A clock notification can originate off the main thread. Keep the
    // observer alive through delivery, including during window teardown.
    dispatch_async(dispatch_get_main_queue(), ^{
        self.notify(self.context, clock);
    });
}

- (void)dealloc {
    [NSNotificationCenter.defaultCenter removeObserver:self];
    [NSWorkspace.sharedWorkspace.notificationCenter removeObserver:self];
    self.releaseContext(self.context);
}
@end

void welkin_observe_ambient(NSWindow *window, void *context,
                            NotifyScene notify, ReleaseScene releaseContext) {
    WelkinAmbient *observer = [WelkinAmbient new];
    observer.context = context;
    observer.notify = notify;
    observer.releaseContext = releaseContext;
    objc_setAssociatedObject(window, &ambientKey, observer, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserver:observer selector:@selector(changed:)
                   name:NSWindowDidChangeOcclusionStateNotification object:window];
    [center addObserver:observer selector:@selector(changed:)
                   name:NSSystemTimeZoneDidChangeNotification object:nil];
    [center addObserver:observer selector:@selector(changed:)
                   name:NSSystemClockDidChangeNotification object:nil];
    [NSWorkspace.sharedWorkspace.notificationCenter addObserver:observer selector:@selector(changed:)
                   name:NSWorkspaceDidWakeNotification object:nil];
}
