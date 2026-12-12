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
