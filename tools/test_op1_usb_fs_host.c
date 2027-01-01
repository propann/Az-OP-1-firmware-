#include "../firmware/usbmsc/op1_usb_fs.h"
#include "../firmware/sdspi/storage_policy.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static uint8_t disk[512 * 32];
static int rd(void *ctx, uint32_t lba, uint32_t n, uint8_t *dst) { (void)ctx; memcpy(dst, disk + lba * 512, n * 512); return 0; }
static int wr(void *ctx, uint32_t lba, uint32_t n, const uint8_t *src) { (void)ctx; memcpy(disk + lba * 512, src, n * 512); return 0; }
static uint32_t cnt(void *ctx) { (void)ctx; return 32; }

static char mount_path[64];
FRESULT f_mount(FATFS *fs, const TCHAR *path, BYTE opt) { (void)fs; (void)opt; strncpy(mount_path, path, sizeof(mount_path)-1); mount_path[63]=0; return FR_OK; }

int main(void) {
    memset(disk, 0, sizeof(disk));
    disk[510] = 0x55; disk[511] = 0xaa;
    UsbDisk d = { rd, wr, cnt, 0 };
    FATFS fs;
    assert(op1_fs_mount_usb(&d, &fs) == 0);
    assert(strcmp(mount_path, "/usb") == 0);
    uint8_t b[512], w[512];
    for (int i = 0; i < 512; ++i) w[i] = (uint8_t)(0x77 ^ i);
    assert(usb_disk_write(OP1_USB_PDRV, w, 8, 1) == RES_OK);
    assert(usb_disk_read(OP1_USB_PDRV, b, 8, 1) == RES_OK && memcmp(b, w, 512) == 0);
    assert(usb_disk_read(OP1_USB_PDRV, b, 0, 1) == RES_OK && b[510] == 0x55 && b[511] == 0xaa);
    char p[128];
    assert(policy_route_recording_multi(p, sizeof(p), 0, 1, 1) == 0 && strcmp(p, "/usb/recordings/take_0001.aif") == 0);
    printf("op1_usb_fs_host_test OK (mount=%s, rec=%s)\n", mount_path, p);
    return 0;
}
