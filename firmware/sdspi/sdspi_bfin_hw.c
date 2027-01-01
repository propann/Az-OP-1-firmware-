#include "sdspi_bfin_hw.h"

BfinSpi bfin_spi0_target(void) {
    BfinSpi s;
#ifdef SDSPI_TARGET_BFIN
    s.regs = (volatile uint32_t *)BFIN_SPI0_BASE;
#else
    s.regs = 0;
#endif
    s.card = 0;
    return s;
}
