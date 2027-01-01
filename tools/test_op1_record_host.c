#include "../firmware/sdspi/sdspi.h"
#include "../firmware/sdspi/op1_storage.h"
#include "../firmware/sdspi/op1_record.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static uint32_t crc32_simple(const uint8_t *p, size_t n) {
    uint32_t c = 0xEDB88320u;
    for (size_t i = 0; i < n; ++i) { c ^= p[i]; for (int k = 0; k < 8; ++k) c = (c >> 1) ^ (0xEDB88320u & (0u - (c & 1))); }
    return ~c;
}

int main(void) {
    static uint8_t img[512 * 64];
    memset(img, 0, sizeof(img));
    img[510] = 0x55; img[511] = 0xaa;
    SdImage image = { img, sizeof(img) };
    SdCard sd; sd_init(&sd, &image);

    Op1Storage st; assert(op1_storage_init(&st, &sd, 1) == 0);
    Op1Recorder rec;
    assert(rec_begin(&rec, &st, 8) == 0);
    assert(strcmp(rec.path, "/sd/recordings/take_0001.wav") == 0);

    /* WAV minimal : header 44 o + payload audio simulé */
    uint8_t wav[44 + 5000];
    memset(wav, 0, sizeof(wav));
    memcpy(wav, "RIFF", 4); memcpy(wav + 8, "WAVEfmt ", 8); memcpy(wav + 36, "data", 4);
    for (size_t i = 44; i < sizeof(wav); ++i) wav[i] = (uint8_t)(i * 7 + 3);
    assert(rec_write(&rec, wav, 44) == 0);          /* header non aligné */
    assert(rec_write(&rec, wav + 44, sizeof(wav) - 44) == 0); /* payload */
    uint32_t written = 0;
    assert(rec_close(&rec, &written) == 0);
    assert(written == sizeof(wav));

    /* relecture bloc par bloc depuis la SD et comparaison */
    uint8_t rd[512];
    size_t blocks = (sizeof(wav) + 511) / 512;
    uint8_t all[sizeof(wav) + 512];
    memset(all, 0, sizeof(all));
    for (size_t b = 0; b < blocks; ++b) {
        assert(sd_read_block(&sd, 8 + (uint32_t)b, rd) == 0);
        memcpy(all + b * 512, rd, 512);
    }
    assert(memcmp(all, wav, sizeof(wav)) == 0);
    printf("record %s bytes=%u crc=%08x OK\n", rec.path, written, crc32_simple(all, sizeof(wav)));

    /* pas de SD => pas de session REC */
    Op1Storage no_sd; assert(op1_storage_init(&no_sd, &sd, 0) == 1);
    Op1Recorder r2; assert(rec_begin(&r2, &no_sd, 8) == 1);
    printf("op1_record_host_test OK\n");
    return 0;
}
