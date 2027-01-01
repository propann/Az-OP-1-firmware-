#include "../firmware/sdspi/sdspi.h"
#include "../firmware/sdspi/op1_sd_fs.h"
#include "../firmware/sdspi/op1_storage.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static char g_mount_path[64];
FRESULT f_mount(FATFS *fs, const TCHAR *path, BYTE opt) {
    (void)fs; (void)opt;
    strncpy(g_mount_path, path, sizeof(g_mount_path) - 1);
    g_mount_path[sizeof(g_mount_path) - 1] = 0;
    return FR_OK;
}

int main(void) {
    static uint8_t img[512 * 32];
    memset(img, 0, sizeof(img));
    img[510] = 0x55; img[511] = 0xaa;
    SdImage image = { img, sizeof(img) };
    SdCard sd; memset(&sd, 0, sizeof(sd)); sd.img = &image; /* bind image avant mount */

    FATFS fs;
    assert(op1_fs_mount_sd(&sd, &fs) == 0);
    assert(strcmp(g_mount_path, "/sd") == 0);
    assert(sd_disk_status(OP1_SD_PDRV) == 0);

    BYTE buf[512];
    assert(sd_disk_read(OP1_SD_PDRV, buf, 0, 1) == RES_OK);
    assert(buf[510] == 0x55 && buf[511] == 0xaa);

    BYTE wr[512], rd[512];
    for (int i = 0; i < 512; ++i) wr[i] = (uint8_t)(0xC3 ^ i);
    assert(sd_disk_write(OP1_SD_PDRV, wr, 8, 1) == RES_OK);
    assert(sd_disk_read(OP1_SD_PDRV, rd, 8, 1) == RES_OK);
    assert(memcmp(wr, rd, 512) == 0);

    DWORD sectors = 0; WORD bs = 0;
    assert(sd_disk_ioctl(OP1_SD_PDRV, GET_SECTOR_COUNT, &sectors) == RES_OK && sectors == 32);
    assert(sd_disk_ioctl(OP1_SD_PDRV, GET_BLOCK_SIZE, &bs) == RES_OK && bs == 1);

    Op1Storage st; assert(op1_storage_init(&st, &sd, 1) == 0);
    char path[128]; assert(op1_storage_record_begin(&st, path, sizeof(path)) == 0);
    assert(strcmp(path, "/sd/recordings/take_0001.wav") == 0);

    printf("op1_sd_fs_host_test OK (mount=%s)\n", g_mount_path);
    return 0;
}
