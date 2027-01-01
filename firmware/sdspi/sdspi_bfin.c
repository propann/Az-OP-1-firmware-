#include "sdspi_bfin.h"

void bfin_spi_init(BfinSpi *s, uint32_t baud) {
    s->regs[BFIN_SPI_BAUD / 4] = baud;
    s->regs[BFIN_SPI_FLG / 4] = 0; /* un seul périphérique SD : CS géré par FLG, simplifié ici */
    s->regs[BFIN_SPI_CTL / 4] = BFIN_SPI_CTL_MSTR | BFIN_SPI_CTL_SPE;
}

uint8_t bfin_spi_xfer(BfinSpi *s, uint8_t out) {
    s->regs[BFIN_SPI_TDBR / 4] = out;
    if (s->card) { /* modèle hôte : le périphérique répond comme le device op1emu */
        s->regs[BFIN_SPI_RDBR / 4] = sd_transfer(s->card, out);
        s->regs[BFIN_SPI_STAT / 4] = (s->regs[BFIN_SPI_STAT / 4] & ~1u) | BFIN_SPI_STAT_RXS | BFIN_SPI_STAT_SPIF;
    }
    uint32_t st;
    do { st = s->regs[BFIN_SPI_STAT / 4]; } while (!(st & (BFIN_SPI_STAT_RXS | BFIN_SPI_STAT_SPIF)));
    uint8_t r = (uint8_t)s->regs[BFIN_SPI_RDBR / 4];
    s->regs[BFIN_SPI_STAT / 4] &= ~(BFIN_SPI_STAT_RXS | BFIN_SPI_STAT_SPIF); /* lecture RDBR */
    return r;
}
