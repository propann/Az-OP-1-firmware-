#include "sdspi.h"
#include <string.h>

static void q(SdCard *sd, uint8_t b) { if (sd->out_len < (int)sizeof(sd->out)) sd->out[sd->out_len++] = b; }
static void qresp(SdCard *sd, uint8_t r) { q(sd, r); }

static void exec_cmd(SdCard *sd) {
    if (sd->cmd_len < 6) { q(sd, 0xff); sd->cmd_len = 0; return; }
    uint8_t c = sd->cmd[0] & 0x3f;
    uint32_t arg = ((uint32_t)sd->cmd[1] << 24) | ((uint32_t)sd->cmd[2] << 16) | ((uint32_t)sd->cmd[3] << 8) | sd->cmd[4];
    sd->cmd_len = 0;
    switch (c) {
        case 0: qresp(sd, 0x01); sd->initialized = 0; break;
        case 8: qresp(sd, 0x01); q(sd, 0); q(sd, 0); q(sd, 0x01); q(sd, 0xaa); break;
        case 55: qresp(sd, 0x01); break;
        case 41: if (arg & 0x40000000u) sd->initialized = 1; qresp(sd, sd->initialized ? 0x00 : 0x01); break;
        case 58: qresp(sd, 0x00); q(sd, 0x80); q(sd, 0xff); q(sd, 0x80); q(sd, 0x00); break;
        case 16: qresp(sd, 0x00); break;
        case 13: qresp(sd, 0x00); break;
        case 17: {
            qresp(sd, 0x00); q(sd, 0xff); q(sd, 0xfe);
            size_t off = (size_t)arg * SD_BLOCK;
            for (int i = 0; i < SD_BLOCK; ++i) q(sd, (off + i < sd->img->size) ? sd->img->data[off + i] : 0);
            q(sd, 0); q(sd, 0);
            break;
        }
        case 24:
            qresp(sd, 0x00);
            sd->write_addr = arg; sd->expect_write = 1; sd->wlen = 0; sd->wtoken = 0;
            break;
        default: qresp(sd, 0x05); break;
    }
}

uint8_t sd_transfer(SdCard *sd, uint8_t out) {
    if (sd->expect_write && sd->out_pos >= sd->out_len) {
        if (!sd->wtoken) { if (out == 0xfe) sd->wtoken = 1; return 0xff; }
        if (sd->wlen < (int)sizeof(sd->wbuf)) sd->wbuf[sd->wlen++] = out;
        if (sd->wlen >= SD_BLOCK + 2) {
            size_t off = (size_t)sd->write_addr * SD_BLOCK;
            if (off + SD_BLOCK <= sd->img->size) memcpy(sd->img->data + off, sd->wbuf, SD_BLOCK);
            sd->expect_write = 0;
            q(sd, 0x05); q(sd, 0xff); q(sd, 0xff);
        }
        return 0xff;
    }
    /* un nouvel octet de commande (0x40..0x7f) prime sur d'anciens octets de
       reponse non drainés ; cmd_len > 0 protege les octets d'argument (ex. 0x40
       d'ACMD41) pendant la trame en cours. */
    if (sd->cmd_len == 0 && (out & 0xc0) == 0x40) {
        sd->out_pos = sd->out_len = 0; sd->expect_write = 0;
        sd->cmd[sd->cmd_len++] = out;
        return 0xff;
    }
    if (sd->out_pos < sd->out_len) return sd->out[sd->out_pos++];
    if (sd->cmd_len > 0) {
        if (sd->cmd_len < 6) sd->cmd[sd->cmd_len++] = out;
        if (sd->cmd_len >= 6) exec_cmd(sd);
        return 0xff;
    }
    return 0xff;
}

void sd_init(SdCard *sd, const SdImage *img) {
    memset(sd, 0, sizeof(*sd)); sd->img = img;
    sd_cmd(sd, 0, 0);
    sd_cmd(sd, 8, 0x1AA);
    for (int i = 0; i < 100; ++i) { sd_cmd(sd, 55, 0); if (sd_cmd(sd, 41, 0x40000000u) == 0) break; }
    sd_cmd(sd, 16, SD_BLOCK);
}

int sd_cmd(SdCard *sd, uint8_t cmd, uint32_t arg) {
    uint8_t frame[6] = { (uint8_t)(0x40 | cmd), (uint8_t)(arg >> 24), (uint8_t)(arg >> 16), (uint8_t)(arg >> 8), (uint8_t)arg, 0x95 };
    for (int i = 0; i < 6; ++i) sd_transfer(sd, frame[i]);
    for (int i = 0; i < 64; ++i) {
        uint8_t r = sd_transfer(sd, 0xff);
        if ((r & 0x80) == 0) return r;
    }
    return -1;
}

int sd_read_block(SdCard *sd, uint32_t block, uint8_t *dst) {
    if (sd_cmd(sd, 17, block) != 0x00) return -1;
    uint8_t tok = 0xff;
    for (int i = 0; i < 64 && tok != 0xfe; ++i) tok = sd_transfer(sd, 0xff);
    if (tok != 0xfe) return -2;
    for (int i = 0; i < SD_BLOCK; ++i) dst[i] = sd_transfer(sd, 0xff);
    sd_transfer(sd, 0xff); sd_transfer(sd, 0xff);
    return 0;
}

int sd_write_block(SdCard *sd, uint32_t block, const uint8_t *src) {
    if (sd_cmd(sd, 24, block) != 0x00) return -1;
    sd_transfer(sd, 0xff);
    sd_transfer(sd, 0xfe);
    for (int i = 0; i < SD_BLOCK; ++i) sd_transfer(sd, src[i]);
    sd_transfer(sd, 0xff); sd_transfer(sd, 0xff);
    for (int i = 0; i < 64; ++i) { uint8_t r = sd_transfer(sd, 0xff); if ((r & 0x1f) == 0x05) return 0; }
    return -2;
}
