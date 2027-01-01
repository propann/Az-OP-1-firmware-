#pragma once
#include <stddef.h>
#include "sdspi.h"

typedef struct {
    SdCard *card;
    int sd_present;
    unsigned next_take;
} Op1Storage;

int op1_storage_init(Op1Storage *st, SdCard *card, int sd_present);
/* 0 = OK et path rempli (/sd/recordings/take_XXXX.aif), 1 = pas de SD -> pas d'enregistrement */
int op1_storage_record_begin(Op1Storage *st, char *path, size_t n);
