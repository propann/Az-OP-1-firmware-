#include "../firmware/sdspi/storage_policy.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>
int main(void) {
    char p[128];
    assert(policy_route_recording_multi(p, sizeof(p), 1, 1, 7) == 0 && strcmp(p, "/sd/recordings/take_0007.aif") == 0);
    assert(policy_route_recording_multi(p, sizeof(p), 0, 1, 7) == 0 && strcmp(p, "/usb/recordings/take_0007.aif") == 0);
    assert(policy_route_recording_multi(p, sizeof(p), 0, 0, 7) == 1);
    printf("policy_multi_host_test OK\n");
    return 0;
}
