#include "az_drive.h"

static int32_t clamp(int32_t value, int32_t lo, int32_t hi) {
    return value < lo ? lo : value > hi ? hi : value;
}

int16_t az_drive_sample(int16_t input, uint32_t gain, uint32_t mix) {
    if (gain > 65536u) gain = 65536u;
    if (mix > 32768u) mix = 32768u;
    /* All products fit an int32_t even at input=-32768 and gain=65536. */
    int32_t driven = ((int32_t)input * (int32_t)gain) / 32768;
    /* Simple original soft knee: unity slope to 0.75 FS, then 1/2 slope. */
    if (driven > 24576) driven = 24576 + (driven - 24576) / 2;
    if (driven < -24576) driven = -24576 + (driven + 24576) / 2;
    driven = clamp(driven, -32768, 32767);
    int32_t result = ((int32_t)input * (32768 - (int32_t)mix) + driven * (int32_t)mix) / 32768;
    return (int16_t)result;
}

void az_drive_process(int16_t *samples, size_t count, uint32_t gain, uint32_t mix) {
    if (!samples) return;
    for (size_t i = 0; i < count; ++i) samples[i] = az_drive_sample(samples[i], gain, mix);
}

void az_drive_block(int16_t *samples, int position, uint32_t drive_q15, uint32_t wet_q15) {
    if (!samples || position < 0 || position > 2) return;
    if (drive_q15 > 32767u) drive_q15 = 32767u;
    if (wet_q15 > 32767u) wet_q15 = 32767u;
    az_drive_process(samples, 64, 32768u + drive_q15 + (drive_q15 == 32767u),
        wet_q15 + (wet_q15 == 32767u));
}
