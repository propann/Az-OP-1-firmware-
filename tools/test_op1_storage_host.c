#include "../firmware/sdspi/sdspi.h"
#include "../firmware/sdspi/op1_storage.h"
#include "../firmware/sdspi/storage_policy.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

int main(void) {
    static uint8_t img[512 * 16];
    memset(img, 0, sizeof(img));
    img[510] = 0x55; img[511] = 0xaa; /* secteur boot FAT */
    SdImage image = { img, sizeof(img) };
    SdCard sd; sd_init(&sd, &image);

    Op1Storage st;
    assert(op1_storage_init(&st, &sd, 1) == 0);
    char path[128];
    assert(op1_storage_record_begin(&st, path, sizeof(path)) == 0);
    assert(strcmp(path, "/sd/recordings/take_0001.aif") == 0);

    uint8_t wr[512], rd[512], boot[512];
    for (int i = 0; i < 512; ++i) wr[i] = (uint8_t)(0x5a ^ i);
    assert(sd_read_block(&sd, 0, boot) == 0 && boot[510] == 0x55 && boot[511] == 0xaa);
    assert(sd_write_block(&sd, 8, wr) == 0);
    assert(sd_read_block(&sd, 8, rd) == 0 && memcmp(wr, rd, 512) == 0);

    Op1Storage no_sd;
    assert(op1_storage_init(&no_sd, &sd, 0) == 1);
    assert(op1_storage_record_begin(&no_sd, path, sizeof(path)) == 1); /* pas de SD -> pas de prise */

    printf("op1_storage_host_test OK\n");
    return 0;
}
