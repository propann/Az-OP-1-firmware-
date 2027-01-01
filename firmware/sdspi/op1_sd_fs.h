#pragma once
#include "sdspi.h"

/* Types FatFs minimaux côté hôte ; en firmware réel (OP1_FIRMWARE) on inclut ff.h/diskio.h. */
#ifndef OP1_FIRMWARE
#include <stdint.h>
typedef uint8_t BYTE;
typedef uint8_t DSTATUS;
typedef uint8_t DRESULT;
typedef uint16_t WORD;
typedef uint32_t DWORD;
typedef unsigned int UINT;
typedef char TCHAR;
typedef struct { int _dummy; } FATFS;
typedef int FRESULT;
#define FR_OK 0
#define RES_OK 0
#define RES_NOTRDY 1
#define STA_NOINIT 0x01
#define CTRL_SYNC 0
#define GET_SECTOR_COUNT 1
#define GET_BLOCK_SIZE 2
extern FRESULT f_mount(FATFS *fs, const TCHAR *path, BYTE opt);
#endif

#define OP1_SD_PDRV 1

void op1_sd_fs_bind(SdCard *card);
DSTATUS sd_disk_status(BYTE pdrv);
DRESULT sd_disk_initialize(BYTE pdrv);
DRESULT sd_disk_read(BYTE pdrv, BYTE *buff, DWORD sector, UINT count);
DRESULT sd_disk_write(BYTE pdrv, const BYTE *buff, DWORD sector, UINT count);
DRESULT sd_disk_ioctl(BYTE pdrv, BYTE cmd, void *buff);
/* monte la SD sur /sd via f_mount ; 0 OK, 1 erreur/pas de SD */
int op1_fs_mount_sd(SdCard *card, FATFS *fs);
