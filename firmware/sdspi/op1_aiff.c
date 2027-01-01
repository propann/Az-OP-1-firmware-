#include "op1_aiff.h"
#include <string.h>

static void put_u32be(uint8_t *p, uint32_t v) {
    p[0] = (uint8_t)(v >> 24); p[1] = (uint8_t)(v >> 16);
    p[2] = (uint8_t)(v >> 8);  p[3] = (uint8_t)v;
}
static void put_u16be(uint8_t *p, uint16_t v) {
    p[0] = (uint8_t)(v >> 8); p[1] = (uint8_t)v;
}

uint32_t op1_aiff_data_bytes(double seconds, uint16_t channels) {
    uint32_t frames = (uint32_t)(seconds * OP1_AIFF_RATE + 0.5);
    return frames * channels * (OP1_AIFF_BITS / 8u);
}

void op1_aiff_rate_extended(uint8_t out10[10], uint32_t rate) {
    /* extended 80-bit big-endian : 1 bit signe (0), 15 bits exposant (biais 16383),
     * mantisse 64 bits avec bit entier implicite en bit 63.
     * rate = 1.xxx * 2^E  →  exposant stocké = 16383 + E, mantisse = rate << (63 - E). */
    if (rate == 0) { memset(out10, 0, 10); return; }
    int lz = 0; uint32_t r = rate;
    while ((r & 0x80000000u) == 0) { r <<= 1; lz++; }
    int E = 31 - lz;                            /* rate = 1.xxx * 2^E */
    uint64_t mant = ((uint64_t)rate) << (63 - E);
    put_u16be(out10, (uint16_t)(16383 + E));
    for (int i = 0; i < 8; i++) out10[2 + i] = (uint8_t)(mant >> (56 - 8 * i));
}

size_t op1_aiff_header(uint8_t *out, uint32_t num_frames, uint16_t channels) {
    uint32_t data = num_frames * channels * (OP1_AIFF_BITS / 8u);
    uint32_t comm_size = 18;
    uint32_t ssnd_size = 8 + data;
    uint32_t form_size = 4 + (8 + comm_size) + (8 + ssnd_size); /* 'AIFF' + chunks */
    uint8_t *p = out;
    memcpy(p, "FORM", 4); put_u32be(p + 4, form_size); memcpy(p + 8, "AIFF", 4); p += 12;
    memcpy(p, "COMM", 4); put_u32be(p + 4, comm_size); p += 8;
    put_u16be(p + 0, channels);
    put_u32be(p + 2, num_frames);
    put_u16be(p + 6, OP1_AIFF_BITS);
    op1_aiff_rate_extended(p + 8, OP1_AIFF_RATE);
    p += 18;
    memcpy(p, "SSND", 4); put_u32be(p + 4, ssnd_size); p += 8;
    put_u32be(p + 0, 0); /* offset */
    put_u32be(p + 4, 0); /* blockSize */
    p += 8;
    return (size_t)(p - out);
}

void op1_aiff_put_sample(uint8_t *p, int16_t s) {
    put_u16be(p, (uint16_t)s);
}
