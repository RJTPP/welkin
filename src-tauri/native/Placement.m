#import <AppKit/AppKit.h>
#import <objc/runtime.h>

// Keep Tauri's window delegate. The observer is owned by the scene window
// and borrows it only on the main thread.
typedef void (*PlaceWindow)(NSWindow *, bool);
static char observerKey;

@interface WelkinPlacement : NSObject
@property(nonatomic, weak) NSWindow *window;
@property(nonatomic) PlaceWindow place;
@property(nonatomic) BOOL dragging;
@end

@implementation WelkinPlacement

- (void)willResize:(NSNotification *)note {
    self.window.alphaValue = 1;
}

- (void)willMove:(NSNotification *)note {
    self.window.alphaValue = 1;
    if (self.dragging || self.window.inLiveResize) return;
    self.dragging = YES;
    [self checkRelease];
}

// AppKit can send several didMove notifications for one drag. Its window
// tracking loop can also consume mouse-up. Check only until the drag ends.
- (void)checkRelease {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 50 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        NSWindow *window = self.window;
        if (!window) return;
        if (NSEvent.pressedMouseButtons & 1) {
            [self checkRelease];
            return;
        }
        self.dragging = NO;
        if (!window.inLiveResize) self.place(window, true);
    });
}

- (void)geometryChanged:(NSNotification *)note {
    // Let AppKit finish applying the new display configuration first.
    dispatch_async(dispatch_get_main_queue(), ^{
        NSWindow *window = self.window;
        if (window && !self.dragging && !window.inLiveResize) self.place(window, false);
    });
}

@end

void welkin_observe_placement(NSWindow *window, PlaceWindow place) {
    WelkinPlacement *observer = [WelkinPlacement new];
    observer.window = window;
    observer.place = place;
    objc_setAssociatedObject(window, &observerKey, observer, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserver:observer selector:@selector(willMove:)
                   name:NSWindowWillMoveNotification object:window];
    [center addObserver:observer selector:@selector(willResize:)
                   name:NSWindowWillStartLiveResizeNotification object:window];
    for (NSString *name in @[NSWindowDidChangeScreenNotification,
                             NSWindowDidChangeBackingPropertiesNotification,
                             NSWindowDidEndLiveResizeNotification]) {
        [center addObserver:observer selector:@selector(geometryChanged:) name:name object:window];
    }
    [center addObserver:observer selector:@selector(geometryChanged:)
                   name:NSApplicationDidChangeScreenParametersNotification object:nil];
}

bool welkin_dragging(NSWindow *window) {
    WelkinPlacement *observer = objc_getAssociatedObject(window, &observerKey);
    return observer.dragging;
}
