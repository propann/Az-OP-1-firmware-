#include "../firmware/sdspi/sdspi.h"
#include "../firmware/sdspi/storage_policy.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

int main(void) {
    static uint8_t img[512 * 8];
    for (int i = 0; i < 512; ++i) img[i] = (uint8_t)i;
    SdImage image = { img, sizeof(img) };
    SdCard sd; sd_init(&sd, &image);
    assert(sd.initialized);

    uint8_t buf[512];
    assert(sd_read_block(&sd, 0, buf) == 0);
    for (int i = 0; i < 512; ++i) assert(buf[i] == (uint8_t)i);

    uint8_t wr[512], rd[512];
    for (int i = 0; i < 512; ++i) wr[i] = (uint8_t)(0xa5 ^ i);
    assert(sd_write_block(&sd, 1, wr) == 0);
    assert(sd_read_block(&sd, 1, rd) == 0);
    assert(memcmp(wr, rd, 512) == 0);

    char p[128];
    assert(policy_sound_logical(p, sizeof(p), "kick.aif") == 0);
    assert(strcmp(p, "/disk/content/audio/kick.aif") == 0);
    assert(policy_route_recording(p, sizeof(p), 1, 1) == 0);
    assert(strcmp(p, "/sd/recordings/take_0001.wav") == 0);
    assert(policy_route_recording(p, sizeof(p), 0, 1) == 1);

    printf("sdspi_host_test OK\n");
    return 0;
}
