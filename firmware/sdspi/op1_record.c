#include "op1_record.h"
#include <string.h>

int rec_begin(Op1Recorder *r, Op1Storage *st, uint32_t start_lba) {
    memset(r, 0, sizeof(*r));
    if (op1_storage_record_begin(st, r->path, sizeof(r->path)) != 0) return 1;
    r->st = st; r->card = st->card; r->lba = start_lba; r->bytes = 0; r->active = 1;
    return 0;
}

int rec_write(Op1Recorder *r, const uint8_t *data, size_t n) {
    if (!r->active || !r->card) return -1;
    /* flux continu : on bufferise, on ne padde qu'à la fin (rec_close) */
    size_t off = 0;
    while (off < n) {
        size_t space = SD_BLOCK - r->pend_len;
        size_t chunk = n - off;
        if (chunk > space) chunk = space;
        memcpy(r->pend + r->pend_len, data + off, chunk);
        r->pend_len += chunk;
        off += chunk;
        if (r->pend_len == SD_BLOCK) {
            if (sd_write_block(r->card, r->lba++, r->pend) != 0) return -2;
            r->pend_len = 0;
        }
    }
    r->bytes += (uint32_t)n;
    return 0;
}

int rec_close(Op1Recorder *r, uint32_t *out_bytes) {
    if (!r->active) return -1;
    if (r->pend_len > 0) { /* dernier bloc paddé à 512 o */
        memset(r->pend + r->pend_len, 0, SD_BLOCK - r->pend_len);
        if (sd_write_block(r->card, r->lba++, r->pend) != 0) return -2;
        r->pend_len = 0;
    }
    r->active = 0;
    if (out_bytes) *out_bytes = r->bytes;
    return 0;
}
