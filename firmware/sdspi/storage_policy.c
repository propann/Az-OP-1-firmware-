#include "storage_policy.h"
#include <stdio.h>
int policy_sound_logical(char *d, size_t n, const char *name) { return snprintf(d, n, POLICY_INTERNAL_ROOT "/content/audio/%s", name) < (int)n ? 0 : -1; }
int policy_record_logical(char *d, size_t n, unsigned take) { return snprintf(d, n, POLICY_SD_ROOT "/recordings/take_%04u.wav", take) < (int)n ? 0 : -1; }
int policy_route_recording(char *d, size_t n, int sd_present, unsigned take) { if (!sd_present) return 1; return policy_record_logical(d, n, take); }
