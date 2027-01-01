#pragma once
#include <stddef.h>
#include <stdint.h>

#define SD_BLOCK 512

typedef struct {
    uint8_t *data;   /* image disque en mémoire (hôte) ou backing réel (cible) */
    size_t size;
} SdImage;

typedef struct {
    const SdImage *img;
    uint8_t cmd[6];
    int cmd_len;
    uint8_t out[600];   /* file de réponse/octets à émettre */
    int out_len;
    int out_pos;
    int initialized;
    int expect_write;
    uint32_t write_addr;
    uint8_t wbuf[SD_BLOCK + 2];
    int wlen;
    int wtoken;
} SdCard;

void sd_init(SdCard *sd, const SdImage *img);
uint8_t sd_transfer(SdCard *sd, uint8_t out); /* 1 octet MOSI -> 1 octet MISO */
int sd_cmd(SdCard *sd, uint8_t cmd, uint32_t arg); /* renvoie R1, -1 si timeout */
int sd_read_block(SdCard *sd, uint32_t block, uint8_t *dst);
int sd_write_block(SdCard *sd, uint32_t block, const uint8_t *src);
