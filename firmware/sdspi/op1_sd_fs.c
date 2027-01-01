#include "op1_sd_fs.h"

static SdCard *g_card = 0;

void op1_sd_fs_bind(SdCard *card) { g_card = card; }

DSTATUS sd_disk_status(BYTE pdrv) {
    return (pdrv == OP1_SD_PDRV && g_card) ? 0 : STA_NOINIT;
}

DRESULT sd_disk_initialize(BYTE pdrv) {
    if (pdrv != OP1_SD_PDRV || !g_card || !g_card->img) return RES_NOTRDY;
    sd_init(g_card, g_card->img);
    return g_card->initialized ? RES_OK : RES_NOTRDY;
}

DRESULT sd_disk_read(BYTE pdrv, BYTE *buff, DWORD sector, UINT count) {
    if (pdrv != OP1_SD_PDRV || !g_card) return RES_NOTRDY;
    for (UINT i = 0; i < count; ++i)
        if (sd_read_block(g_card, sector + i, buff + i * SD_BLOCK) != 0) return RES_NOTRDY;
    return RES_OK;
}

DRESULT sd_disk_write(BYTE pdrv, const BYTE *buff, DWORD sector, UINT count) {
    if (pdrv != OP1_SD_PDRV || !g_card) return RES_NOTRDY;
    for (UINT i = 0; i < count; ++i)
        if (sd_write_block(g_card, sector + i, buff + i * SD_BLOCK) != 0) return RES_NOTRDY;
    return RES_OK;
}

DRESULT sd_disk_ioctl(BYTE pdrv, BYTE cmd, void *buff) {
    if (pdrv != OP1_SD_PDRV || !g_card || !g_card->img) return RES_NOTRDY;
    switch (cmd) {
        case CTRL_SYNC: return RES_OK;
        case GET_SECTOR_COUNT: *(DWORD *)buff = (DWORD)(g_card->img->size / SD_BLOCK); return RES_OK;
        case GET_BLOCK_SIZE: *(WORD *)buff = 1; return RES_OK;
        default: return RES_NOTRDY;
    }
}

int op1_fs_mount_sd(SdCard *card, FATFS *fs) {
    if (!card || !card->img) return 1;
    op1_sd_fs_bind(card);
    if (sd_disk_initialize(OP1_SD_PDRV) != RES_OK) return 1;
    return f_mount(fs, "/sd", 1) == FR_OK ? 0 : 1;
}
