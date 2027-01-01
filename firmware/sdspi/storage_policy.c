#include "storage_policy.h"
#include <stdio.h>
int policy_sound_logical(char *d, size_t n, const char *name) { return snprintf(d, n, POLICY_INTERNAL_ROOT "/user/audio/%s", name) < (int)n ? 0 : -1; }
int policy_record_logical(char *d, size_t n, unsigned take) { return snprintf(d, n, POLICY_SD_ROOT "/recordings/take_%04u.aif", take) < (int)n ? 0 : -1; }
int policy_route_recording(char *d, size_t n, int sd_present, unsigned take) { if (!sd_present) return 1; return policy_record_logical(d, n, take); }
int policy_record_logical_root(char *d, size_t n, const char *root, unsigned take) {
    return snprintf(d, n, "%s/recordings/take_%04u.aif", root, take) < (int)n ? 0 : -1;
}
int policy_route_recording_multi(char *d, size_t n, int sd_present, int usb_present, unsigned take) {
    if (sd_present) return policy_record_logical_root(d, n, POLICY_SD_ROOT, take);
    if (usb_present) return policy_record_logical_root(d, n, "/usb", take);
    return 1;
}
