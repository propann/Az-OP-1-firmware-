#include "az_drive.h"
#include <assert.h>
#include <limits.h>
#include <stdio.h>

int main(void) {
    assert(az_drive_sample(0, 65536, 32768) == 0);
    assert(az_drive_sample(10000, 32768, 32768) == 10000);
    assert(az_drive_sample(10000, 65536, 32768) == 20000);
    assert(az_drive_sample(16000, 65536, 32768) == 28288);
    assert(az_drive_sample(-16000, 65536, 32768) == -28288);
    assert(az_drive_sample(INT16_MAX, 65536, 32768) == INT16_MAX);
    assert(az_drive_sample(INT16_MIN, 65536, 32768) == INT16_MIN);
    assert(az_drive_sample(10000, 0, 32768) == 0);
    assert(az_drive_sample(10000, 0, 16384) == 5000);
    assert(az_drive_sample(10000, UINT32_MAX, UINT32_MAX) == 20000);
    for (int32_t i = INT16_MIN; i <= INT16_MAX; ++i) {
        assert(az_drive_sample((int16_t)i, 65536, 0) == i);
        const int16_t v = az_drive_sample((int16_t)i, 65536, 32768);
        if (i > INT16_MIN) assert(v >= az_drive_sample((int16_t)(i-1),65536,32768));
    }
    int16_t buffer[] = {99, 0, -16000, 16000, -99};
    az_drive_process(buffer+1, 3, 65536, 32768);
    assert(buffer[0]==99 && buffer[1]==0 && buffer[2]==-28288 && buffer[3]==28288 && buffer[4]==-99);
    az_drive_process(NULL, 999, 0, 0);
    az_drive_process(buffer, 0, 0, 0);
    assert(buffer[0]==99);
    int16_t block[66] = {90};
    for (int j=1;j<=64;++j) block[j]=10000;
    block[65]=-90;
    az_drive_block(block+1, 0, 32767, 32767);
    for (int j=1;j<=64;++j) assert(block[j]==20000);
    assert(block[0]==90 && block[65]==-90);
    az_drive_block(block+1, 3, 0, 32767);
    assert(block[1]==20000);
    az_drive_block(block+1, 2, 32767, 0);
    assert(block[1]==20000);
    puts("AZ Drive host tests PASS");
    return 0;
}
