#include "op1_usb_fs.h"

static UsbDisk *g_disk = 0;

void op1_usb_fs_bind(UsbDisk *disk) { g_disk = disk; }

DSTATUS usb_disk_status(BYTE pdrv) { return (pdrv == OP1_USB_PDRV && g_disk) ? 0 : STA_NOINIT; }
DRESULT usb_disk_initialize(BYTE pdrv) { return (pdrv == OP1_USB_PDRV && g_disk) ? RES_OK : RES_NOTRDY; }

DRESULT usb_disk_read(BYTE pdrv, BYTE *buff, DWORD sector, UINT count) {
    if (pdrv != OP1_USB_PDRV || !g_disk || !g_disk->read_sectors) return RES_NOTRDY;
    return g_disk->read_sectors(g_disk->ctx, sector, count, buff) == 0 ? RES_OK : RES_NOTRDY;
}
DRESULT usb_disk_write(BYTE pdrv, const BYTE *buff, DWORD sector, UINT count) {
    if (pdrv != OP1_USB_PDRV || !g_disk || !g_disk->write_sectors) return RES_NOTRDY;
    return g_disk->write_sectors(g_disk->ctx, sector, count, buff) == 0 ? RES_OK : RES_NOTRDY;
}
DRESULT usb_disk_ioctl(BYTE pdrv, BYTE cmd, void *buff) {
    if (pdrv != OP1_USB_PDRV || !g_disk) return RES_NOTRDY;
    switch (cmd) {
        case CTRL_SYNC: return RES_OK;
        case GET_SECTOR_COUNT: *(DWORD *)buff = g_disk->sector_count ? g_disk->sector_count(g_disk->ctx) : 0; return RES_OK;
        case GET_BLOCK_SIZE: *(WORD *)buff = 1; return RES_OK;
        default: return RES_NOTRDY;
    }
}

int op1_fs_mount_usb(UsbDisk *disk, FATFS *fs) {
    if (!disk) return 1;
    op1_usb_fs_bind(disk);
    if (usb_disk_initialize(OP1_USB_PDRV) != RES_OK) return 1;
    return f_mount(fs, "/usb", 1) == FR_OK ? 0 : 1;
}
