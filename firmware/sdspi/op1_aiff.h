#pragma once
/* Writer AIFF (format .aif/.aiff de l'OP-1) — spec notes Drive :
 * 44,1 kHz, 16 bits, mono (synth/drum/tape), stéréo (album side_a/side_b).
 * AIFF = big-endian, taux en virgule flottante étendue 80 bits (IEEE 754). */
#include <stddef.h>
#include <stdint.h>

#define OP1_AIFF_RATE   44100u
#define OP1_AIFF_BITS   16u
#define OP1_AIFF_HEADER_BYTES 54u  /* FORM(12) + COMM(8+18) + SSND(8+8) */

/* Nombre d'octets de données (SSND) pour une durée en secondes. */
uint32_t op1_aiff_data_bytes(double seconds, uint16_t channels);

/* Écrit l'en-tête AIFF complet (54 o) dans out.
 * num_frames = trames (pas octets) ; renvoie OP1_AIFF_HEADER_BYTES. */
size_t op1_aiff_header(uint8_t *out, uint32_t num_frames, uint16_t channels);

/* Écrit un taux d'échantillonnage en extended 80-bit big-endian (10 o). */
void op1_aiff_rate_extended(uint8_t out10[10], uint32_t rate);

/* Écrit un échantillon 16 bits signé en big-endian (AIFF). */
void op1_aiff_put_sample(uint8_t *p, int16_t s);
