#pragma once
#include "../sdspi/op1_sd_fs.h" /* types FatFs/diskio minimaux côté hôte */
#include <stdint.h>

#define OP1_USB_PDRV 2

/* Disque USB MSC côté firmware : callbacks branchés sur TinyUSB/smx host. */
typedef struct {
    int (*read_sectors)(void *ctx, uint32_t lba, uint32_t count, uint8_t *dst);
    int (*write_sectors)(void *ctx, uint32_t lba, uint32_t count, const uint8_t *src);
    uint32_t (*sector_count)(void *ctx);
    void *ctx;
} UsbDisk;

void op1_usb_fs_bind(UsbDisk *disk);
DSTATUS usb_disk_status(BYTE pdrv);
DRESULT usb_disk_initialize(BYTE pdrv);
DRESULT usb_disk_read(BYTE pdrv, BYTE *buff, DWORD sector, UINT count);
DRESULT usb_disk_write(BYTE pdrv, const BYTE *buff, DWORD sector, UINT count);
DRESULT usb_disk_ioctl(BYTE pdrv, BYTE cmd, void *buff);
/* monte la clef USB sur /usb ; 0 OK */
int op1_fs_mount_usb(UsbDisk *disk, FATFS *fs);
