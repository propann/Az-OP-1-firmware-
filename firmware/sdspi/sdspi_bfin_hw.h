#pragma once
#include "sdspi_bfin.h"
/* Sur cible Blackfin : bus réelle SPI0, le matériel fait le transfert (card=NULL).
 * En hôte : renvoie un bus nul, à ne pas utiliser. */
BfinSpi bfin_spi0_target(void);
