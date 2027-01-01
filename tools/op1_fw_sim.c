/* Simulateur hôte d'un firmware OP-1 adapté : enregistre un WAV sur une image SD
 * via le driver sdspi, sauvegarde l'image, puis relit et vérifie le WAV. */
#include "../firmware/sdspi/sdspi.h"
#include "../firmware/sdspi/op1_storage.h"
#include "../firmware/sdspi/op1_record.h"
#include <assert.h>
#include <math.h>
#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define RATE 44100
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
static void put_u32le(uint8_t *p, uint32_t v) { p[0]=v; p[1]=v>>8; p[2]=v>>16; p[3]=v>>24; }
static void put_u16le(uint8_t *p, uint16_t v) { p[0]=v; p[1]=v>>8; }
static uint32_t crc(const uint8_t *p, size_t n) { uint32_t c=0xEDB88320u; for(size_t i=0;i<n;i++){c^=p[i]; for(int k=0;k<8;k++) c=(c>>1)^(0xEDB88320u & (0u-(c&1)));} return ~c; }

int main(int argc, char **argv) {
    const char *path = argc > 1 ? argv[1] : "/tmp/op1_fw_sim_sd.img";
    int seconds = argc > 2 ? atoi(argv[2]) : 2;
    size_t img_size = 16u * 1024 * 1024;

    /* crée une image brute si absente (pas de FAT ici, test niveau bloc) */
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

    uint32_t data_bytes = (uint32_t)seconds * RATE * 2;
    uint8_t hdr[44] = {0};
    memcpy(hdr, "RIFF", 4); put_u32le(hdr + 4, 36 + data_bytes); memcpy(hdr + 8, "WAVE", 4);
    memcpy(hdr + 12, "fmt ", 4); put_u32le(hdr + 16, 16); put_u16le(hdr + 20, 1); put_u16le(hdr + 22, 1);
    put_u32le(hdr + 24, RATE); put_u32le(hdr + 28, RATE * 2); put_u16le(hdr + 32, 2); put_u16le(hdr + 34, 16);
    memcpy(hdr + 36, "data", 4); put_u32le(hdr + 40, data_bytes);
    assert(rec_write(&rec, hdr, 44) == 0);

    uint32_t total = data_bytes;
    uint8_t chunk[4096];
    for (uint32_t off = 0; off < total; off += sizeof(chunk)) {
        size_t n = total - off < sizeof(chunk) ? total - off : sizeof(chunk);
        for (size_t i = 0; i < n; i += 2) {
            double t = (double)(off + i) / (2.0 * RATE);
            int16_t s = (int16_t)(12000.0 * sin(2.0 * M_PI * 220.0 * t));
            put_u16le(chunk + i, (uint16_t)s);
        }
        assert(rec_write(&rec, chunk, n) == 0);
    }
    uint32_t written = 0; assert(rec_close(&rec, &written) == 0);
    assert(written == 44 + data_bytes);
    assert(save_image(path, img, size) == 0);
    printf("saved %s bytes=%u crc=%08x\n", path, written, crc(img + START_LBA * 512, written));

    /* relecture depuis le fichier image rechargé */
    size_t size2 = 0; uint8_t *img2 = load_image(path, &size2); assert(img2 && size2 == size);
    SdImage image2 = { img2, size2 }; SdCard sd2; sd_init(&sd2, &image2);
    size_t blocks = (44 + data_bytes + 511) / 512;
    uint8_t *all = calloc(blocks, 512);
    for (size_t b = 0; b < blocks; ++b) { uint8_t tmp[512]; assert(sd_read_block(&sd2, START_LBA + b, tmp) == 0); memcpy(all + b * 512, tmp, 512); }
    assert(memcmp(all, "RIFF", 4) == 0 && memcmp(all + 8, "WAVE", 4) == 0 && memcmp(all + 36, "data", 4) == 0);
    assert((uint32_t)(all[40] | (all[41] << 8) | (all[42] << 16) | (all[43] << 24)) == data_bytes);
    assert(crc(all, written) == crc(img + START_LBA * 512, written));
    printf("verify OK: WAV %u s, data=%u bytes, crc=%08x, path=%s\n", seconds, data_bytes, crc(all, written), rec.path);
    return 0;
}
