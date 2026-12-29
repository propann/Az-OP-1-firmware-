#ifndef AZ_DRIVE_H
#define AZ_DRIVE_H
#include <stdint.h>
#include <stddef.h>
/* Original fixed-point effect. gain: 0..65536 (0..2x), mix: 0..32768. */
int16_t az_drive_sample(int16_t input, uint32_t gain, uint32_t mix);
void az_drive_process(int16_t *samples, size_t count, uint32_t gain, uint32_t mix);
void az_drive_block(int16_t *samples, int position, uint32_t drive_q15, uint32_t wet_q15);
#endif
