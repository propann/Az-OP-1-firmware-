#include "../firmware/sdspi/sdspi.h"
#include "../firmware/sdspi/sdspi_bfin.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

int main(void) {
    static uint8_t img[512 * 8];
    SdImage image = { img, sizeof(img) };
    SdCard sd; sd_init(&sd, &image); /* état carte prêt, on va le piloter via registres */

    uint32_t regs[8] = {0};
    BfinSpi bus = { regs, &sd };
    bfin_spi_init(&bus, 2);
    assert(regs[BFIN_SPI_CTL / 4] == (BFIN_SPI_CTL_MSTR | BFIN_SPI_CTL_SPE));
    assert(regs[BFIN_SPI_BAUD / 4] == 2);

    /* CMD0 via registres : 0x40,0,0,0,0,0x95 puis lire R1 */
    uint8_t frame[6] = {0x40, 0, 0, 0, 0, 0x95};
    for (int i = 0; i < 6; ++i) (void)bfin_spi_xfer(&bus, frame[i]);
    uint8_t r = 0xff;
    for (int i = 0; i < 64; ++i) { r = bfin_spi_xfer(&bus, 0xff); if ((r & 0x80) == 0) break; }
    assert(r == 0x01);

    printf("sdspi_bfin_host_test OK\n");
    return 0;
}
