#pragma once
#include <stddef.h>
#include <stdint.h>
#include "op1_storage.h"

typedef struct {
    Op1Storage *st;
    SdCard *card;
    char path[128];
    uint32_t lba;      /* prochain bloc à écrire sur la SD */
    uint32_t bytes;    /* octets utiles écrits */
    uint8_t pend[SD_BLOCK]; /* buffer de flux continu entre rec_write */
    size_t pend_len;
    int active;
} Op1Recorder;

int rec_begin(Op1Recorder *r, Op1Storage *st, uint32_t start_lba); /* 0 OK, 1 pas de SD */
int rec_write(Op1Recorder *r, const uint8_t *data, size_t n);        /* pad 512, écrit des blocs */
int rec_close(Op1Recorder *r, uint32_t *out_bytes);
