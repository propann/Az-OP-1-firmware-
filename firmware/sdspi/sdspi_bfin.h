#pragma once
#include <stdint.h>
#include "sdspi.h"

/* Blackfin BF52x SPI0 (à confirmer datasheet, point d'insertion op1emu) */
#define BFIN_SPI0_BASE 0xFFC00400u
#define BFIN_SPI_CTL   0x00u
#define BFIN_SPI_FLG   0x04u
#define BFIN_SPI_STAT  0x08u
#define BFIN_SPI_TDBR  0x0Cu
#define BFIN_SPI_RDBR  0x10u
#define BFIN_SPI_BAUD  0x14u
#define BFIN_SPI_CTL_MSTR 0x8000u
#define BFIN_SPI_CTL_SPE  0x4000u
#define BFIN_SPI_STAT_RXS  0x0002u
#define BFIN_SPI_STAT_SPIF 0x0004u

typedef struct {
    volatile uint32_t *regs; /* BFIN_SPI0_BASE sur cible, tableau mock en test hôte */
    SdCard *card;            /* hôte: modèle SD ; cible: NULL (le hardware fait le transfert) */
} BfinSpi;

void bfin_spi_init(BfinSpi *s, uint32_t baud);
uint8_t bfin_spi_xfer(BfinSpi *s, uint8_t out);
