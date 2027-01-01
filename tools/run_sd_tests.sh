#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

echo '== Python: proto SD/SPI + FAT16 + policy =='
python3 -m unittest tools.test_proto_spi_sd -v

CC=${CC:-gcc}
CFLAGS='-std=c99 -O2 -Wall -Wextra -I firmware/sdspi'
FW='firmware/sdspi/sdspi.c firmware/sdspi/storage_policy.c firmware/sdspi/op1_storage.c firmware/sdspi/op1_record.c'

echo '== C host: driver SD/SPI =='
$CC $CFLAGS tools/test_sdspi_host.c firmware/sdspi/sdspi.c firmware/sdspi/storage_policy.c -o /tmp/test_sdspi_host
/tmp/test_sdspi_host

echo '== C host: glue registres Blackfin SPI0 =='
$CC $CFLAGS tools/test_sdspi_bfin_host.c firmware/sdspi/sdspi.c firmware/sdspi/sdspi_bfin.c firmware/sdspi/storage_policy.c -o /tmp/test_sdspi_bfin_host
/tmp/test_sdspi_bfin_host

echo '== C host: storage policy / record =='
$CC $CFLAGS tools/test_op1_storage_host.c $FW -o /tmp/test_op1_storage_host
/tmp/test_op1_storage_host
$CC $CFLAGS tools/test_op1_record_host.c $FW -o /tmp/test_op1_record_host
/tmp/test_op1_record_host

echo '== C host: simulateur firmware adapté (WAV 2 s sur image SD) =='
$CC $CFLAGS tools/op1_fw_sim.c $FW -lm -o /tmp/op1_fw_sim
rm -f /tmp/op1_fw_sim_sd.img
/tmp/op1_fw_sim /tmp/op1_fw_sim_sd.img 2

echo '== C host: record AIFF de bout en bout sur image SD (spec .aif 44,1kHz/16b) =='
$CC $CFLAGS tools/op1_fw_sim_aiff.c $FW firmware/sdspi/op1_aiff.c -lm -o /tmp/op1_fw_sim_aiff
rm -f /tmp/op1_fw_sim_aiff_sd.img /tmp/op1_fw_sim_take_0001.aif
/tmp/op1_fw_sim_aiff /tmp/op1_fw_sim_aiff_sd.img /tmp/op1_fw_sim_take_0001.aif 2
python3 tools/test_op1_aiff_parse.py /tmp/op1_fw_sim_take_0001.aif

echo '== C host: policy multi chemin SD puis USB =='
$CC $CFLAGS tools/test_policy_multi_host.c firmware/sdspi/storage_policy.c -o /tmp/test_policy_multi_host
/tmp/test_policy_multi_host

echo '== C host: USB MSC -> /usb =='
$CC $CFLAGS -I firmware/usbmsc tools/test_op1_usb_fs_host.c firmware/usbmsc/op1_usb_fs.c firmware/sdspi/storage_policy.c -o /tmp/test_op1_usb_fs_host
/tmp/test_op1_usb_fs_host

echo '== C host: writer AIFF (spec OP-1 .aif 44,1kHz/16b) =='
$CC $CFLAGS tools/test_op1_aiff_host.c firmware/sdspi/op1_aiff.c -lm -o /tmp/test_op1_aiff_host
/tmp/test_op1_aiff_host
python3 tools/test_op1_aiff_parse.py /tmp/test_op1_aiff.aif

echo '== Patch op1emu présent =='
ls -l patches/op1emu-spi-sd-20270101*.patch

echo 'ALL SD TESTS OK'
