/* Simu hôte de bout en bout : enregistre un fichier AIFF (spec OP-1 : 44,1 kHz,
 * 16 bits, mono) dans une image SD via sdspi + op1_record, sauvegarde l'image,
 * relit les blocs et vérifie l'en-tête AIFF. Le fichier .aif extrait de l'image
 * est ensuite validé par tools/test_op1_aiff_parse.py (parseur indépendant). */
#include "../firmware/sdspi/sdspi.h"
#include "../firmware/sdspi/op1_storage.h"
#include "../firmware/sdspi/op1_record.h"
#include "../firmware/sdspi/op1_aiff.h"
#include <assert.h>
#include <math.h>
#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define START_LBA 8

static uint8_t *load_image(const char *path, size_t *size) {
    FILE *f = fopen(path, "rb");
    if (!f) return NULL;
    fseek(f, 0, SEEK_END); long n = ftell(f); fseek(f, 0, SEEK_SET);
    uint8_t *buf = malloc(n);
    if (fread(buf, 1, n, f) != (size_t)n) { fclose(f); free(buf); return NULL; }
    fclose(f); *size = n; return buf;
}
static int save_image(const char *path, const uint8_t *buf, size_t size) {
    FILE *f = fopen(path, "wb");
    if (!f) return -1;
    if (fwrite(buf, 1, size, f) != size) { fclose(f); return -1; }
    fclose(f); return 0;
}
static uint32_t crc(const uint8_t *p, size_t n) { uint32_t c=0xEDB88320u; for(size_t i=0;i<n;i++){c^=p[i]; for(int k=0;k<8;k++) c=(c>>1)^(0xEDB88320u & (0u-(c&1)));} return ~c; }

int main(int argc, char **argv) {
    const char *path = argc > 1 ? argv[1] : "/tmp/op1_fw_sim_aiff_sd.img";
    const char *extract = argc > 2 ? argv[2] : "/tmp/op1_fw_sim_take_0001.aif";
    int seconds = argc > 3 ? atoi(argv[3]) : 2;
    size_t img_size = 16u * 1024 * 1024;

    if (!load_image(path, &(size_t){0})) {
        FILE *f = fopen(path, "wb"); assert(f); uint8_t *z = calloc(1, img_size); assert(z);
        z[510] = 0x55; z[511] = 0xaa; assert(fwrite(z, 1, img_size, f) == img_size); fclose(f); free(z);
    }

    size_t size = 0; uint8_t *img = load_image(path, &size); assert(img && size >= img_size);
    SdImage image = { img, size };
    SdCard sd; sd_init(&sd, &image);

    Op1Storage st; assert(op1_storage_init(&st, &sd, 1) == 0);
    Op1Recorder rec; assert(rec_begin(&rec, &st, START_LBA) == 0);
    printf("record -> %s (lba=%u)\n", rec.path, rec.lba);

    uint32_t frames = (uint32_t)seconds * OP1_AIFF_RATE;
    uint32_t data_bytes = frames * 2u; /* mono 16 bits */
    uint8_t hdr[OP1_AIFF_HEADER_BYTES];
    assert(op1_aiff_header(hdr, frames, 1) == OP1_AIFF_HEADER_BYTES);
    assert(rec_write(&rec, hdr, sizeof hdr) == 0);

    uint8_t chunk[4096];
    for (uint32_t off = 0; off < data_bytes; off += sizeof(chunk)) {
        size_t n = data_bytes - off < sizeof(chunk) ? data_bytes - off : sizeof(chunk);
        for (size_t i = 0; i + 1 < n; i += 2) {
            double t = (double)(off + i) / (2.0 * OP1_AIFF_RATE);
            int16_t s = (int16_t)(12000.0 * sin(2.0 * M_PI * 220.0 * t));
            op1_aiff_put_sample(chunk + i, s); /* big-endian */
        }
        if (n & 1) chunk[n - 1] = 0;
        assert(rec_write(&rec, chunk, n) == 0);
    }
    uint32_t written = 0; assert(rec_close(&rec, &written) == 0);
    assert(written == OP1_AIFF_HEADER_BYTES + data_bytes);
    assert(save_image(path, img, size) == 0);
    printf("saved %s bytes=%u crc=%08x\n", path, written, crc(img + START_LBA * 512, written));

    /* relecture depuis l'image rechargée + extraction du .aif */
    size_t size2 = 0; uint8_t *img2 = load_image(path, &size2); assert(img2 && size2 == size);
    SdImage image2 = { img2, size2 }; SdCard sd2; sd_init(&sd2, &image2);
    size_t blocks = (written + 511) / 512;
    uint8_t *all = calloc(blocks, 512);
    for (size_t b = 0; b < blocks; ++b) { uint8_t tmp[512]; assert(sd_read_block(&sd2, START_LBA + b, tmp) == 0); memcpy(all + b * 512, tmp, 512); }
    assert(memcmp(all, "FORM", 4) == 0 && memcmp(all + 8, "AIFF", 4) == 0);
    assert(memcmp(all + 12, "COMM", 4) == 0 && memcmp(all + 38, "SSND", 4) == 0);
    assert(crc(all, written) == crc(img + START_LBA * 512, written));
    FILE *ef = fopen(extract, "wb"); assert(ef);
    assert(fwrite(all, 1, written, ef) == written); fclose(ef);
    printf("verify OK: AIFF %u s, frames=%u, data=%u bytes, crc=%08x, path=%s, extrait=%s\n",
           seconds, frames, data_bytes, crc(all, written), rec.path, extract);
    return 0;
}
