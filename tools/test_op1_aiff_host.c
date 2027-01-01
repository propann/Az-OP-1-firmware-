/* Test hôte du writer AIFF (op1_aiff) :
 * - construit un en-tête 2 s mono 44,1 kHz 16 bits et vérifie chaque champ ;
 * - cas stéréo (album) 1 s ;
 * - écrit un vrai fichier .aif (sinus 440 Hz) vérifié ensuite par le parser Python aifc. */
#include "../firmware/sdspi/op1_aiff.h"
#include <assert.h>
#include <math.h>
#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static uint32_t get_u32be(const uint8_t *p) {
    return ((uint32_t)p[0] << 24) | ((uint32_t)p[1] << 16) | ((uint32_t)p[2] << 8) | p[3];
}
static uint16_t get_u16be(const uint8_t *p) {
    return (uint16_t)(((uint16_t)p[0] << 8) | p[1]);
}

int main(void) {
    uint8_t hdr[OP1_AIFF_HEADER_BYTES];

    /* --- cas mono 2 s (synth/drum/tape) --- */
    uint32_t frames = 2u * OP1_AIFF_RATE;          /* 88200 */
    size_t n = op1_aiff_header(hdr, frames, 1);
    assert(n == OP1_AIFF_HEADER_BYTES);
    assert(memcmp(hdr, "FORM", 4) == 0);
    uint32_t form_size = get_u32be(hdr + 4);
    uint32_t data = frames * 2u;                    /* 176400 */
    assert(form_size == 4 + (8 + 18) + (8 + 8 + data));
    assert(memcmp(hdr + 8, "AIFF", 4) == 0);
    assert(memcmp(hdr + 12, "COMM", 4) == 0);
    assert(get_u32be(hdr + 16) == 18);
    assert(get_u16be(hdr + 20) == 1);               /* mono */
    assert(get_u32be(hdr + 22) == frames);          /* 88200 */
    assert(get_u16be(hdr + 26) == 16);              /* 16 bits */
    /* taux 44100 en extended 80-bit : 40 0E AC 44 00 00 00 00 00 00 */
    static const uint8_t want_rate[10] = {0x40,0x0E,0xAC,0x44,0,0,0,0,0,0};
    assert(memcmp(hdr + 28, want_rate, 10) == 0);
    assert(memcmp(hdr + 38, "SSND", 4) == 0);
    assert(get_u32be(hdr + 42) == 8 + data);
    assert(get_u32be(hdr + 46) == 0 && get_u32be(hdr + 50) == 0);
    printf("header mono 2s: OK (frames=%u data=%u form=%u)\n", frames, data, form_size);

    /* --- cas stéréo 1 s (album) --- */
    n = op1_aiff_header(hdr, OP1_AIFF_RATE, 2);
    assert(get_u16be(hdr + 20) == 2);
    assert(get_u32be(hdr + 22) == OP1_AIFF_RATE);
    assert(get_u32be(hdr + 42) == 8 + OP1_AIFF_RATE * 2u * 2u);
    printf("header stéréo 1s: OK\n");

    /* --- échantillon big-endian --- */
    uint8_t s2[2]; op1_aiff_put_sample(s2, (int16_t)0x1234);
    assert(s2[0] == 0x12 && s2[1] == 0x34);
    op1_aiff_put_sample(s2, (int16_t)-2);          /* 0xFFFE */
    assert(s2[0] == 0xFF && s2[1] == 0xFE);
    printf("sample BE: OK\n");

    /* --- data_bytes --- */
    assert(op1_aiff_data_bytes(2.0, 1) == 176400u);
    assert(op1_aiff_data_bytes(1.0, 2) == 176400u);
    printf("data_bytes: OK\n");

    /* --- fichier .aif réel : sinus 440 Hz, 2 s mono --- */
    const char *path = "/tmp/test_op1_aiff.aif";
    FILE *f = fopen(path, "wb");
    assert(f);
    uint8_t h[OP1_AIFF_HEADER_BYTES];
    op1_aiff_header(h, frames, 1);
    fwrite(h, 1, sizeof h, f);
    for (uint32_t i = 0; i < frames; i++) {
        int16_t s = (int16_t)(12000.0 * sin(2.0 * M_PI * 440.0 * i / OP1_AIFF_RATE));
        uint8_t b[2]; op1_aiff_put_sample(b, s);
        fwrite(b, 1, 2, f);
    }
    fclose(f);
    printf("fichier écrit: %s (%u trames)\n", path, frames);
    printf("op1_aiff_host_test OK\n");
    return 0;
}
