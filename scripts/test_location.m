// Standalone Mac test. Inject state without creating a CLLocationManager.
#import "../src-tauri/native/Location.m"
#include <assert.h>

int main(void) {
    @autoreleasepool {
        double lat, lon;
        welkin_location(2, 1, NULL, NULL);
        assert(welkin_location(0, 1, &lat, &lon) == Unavailable);
        current = [WelkinFix new];
        retired = 3;
        current.token = 3;
        current.status = Finding;
        welkin_location(2, 1, NULL, NULL);
        assert(welkin_location(1, 3, &lat, &lon) == Finding);
        assert(welkin_location(0, 1, &lat, &lon) == Unavailable);
        assert(current.token == 3);
        welkin_location(2, 3, NULL, NULL);
        assert(!current);
    }
}
