# Build/check helpers — hôte par défaut, cible Blackfin via SDSPI_TARGET_BFIN
CC ?= gcc
CFLAGS ?= -std=c99 -O2 -Wall -Wextra -I .
ROOT := ../..

.PHONY: test host-check target-check clean

test: host-check
	$(ROOT)/tools/run_sd_tests.sh

host-check:
	$(CC) $(CFLAGS) $(ROOT)/tools/test_sdspi_host.c sdspi.c storage_policy.c -o /tmp/test_sdspi_host && /tmp/test_sdspi_host
	$(CC) $(CFLAGS) $(ROOT)/tools/test_sdspi_bfin_host.c sdspi.c sdspi_bfin.c storage_policy.c -o /tmp/test_sdspi_bfin_host && /tmp/test_sdspi_bfin_host
	$(CC) $(CFLAGS) $(ROOT)/tools/test_op1_storage_host.c sdspi.c storage_policy.c op1_storage.c -o /tmp/test_op1_storage_host && /tmp/test_op1_storage_host
	$(CC) $(CFLAGS) $(ROOT)/tools/test_op1_record_host.c sdspi.c storage_policy.c op1_storage.c op1_record.c -o /tmp/test_op1_record_host && /tmp/test_op1_record_host
	$(CC) $(CFLAGS) $(ROOT)/tools/test_op1_sd_fs_host.c sdspi.c storage_policy.c op1_storage.c op1_record.c op1_sd_fs.c -o /tmp/test_op1_sd_fs_host && /tmp/test_op1_sd_fs_host
	$(CC) $(CFLAGS) -I ../usbmsc $(ROOT)/tools/test_op1_usb_fs_host.c ../usbmsc/op1_usb_fs.c storage_policy.c -o /tmp/test_op1_usb_fs_host && /tmp/test_op1_usb_fs_host
	$(CC) $(CFLAGS) $(ROOT)/tools/test_policy_multi_host.c storage_policy.c -o /tmp/test_policy_multi_host && /tmp/test_policy_multi_host
	$(CC) $(CFLAGS) $(ROOT)/tools/test_op1_aiff_host.c op1_aiff.c -lm -o /tmp/test_op1_aiff_host && /tmp/test_op1_aiff_host
	$(CC) $(CFLAGS) $(ROOT)/tools/op1_fw_sim_aiff.c sdspi.c storage_policy.c op1_storage.c op1_record.c op1_aiff.c -lm -o /tmp/op1_fw_sim_aiff && rm -f /tmp/op1_fw_sim_aiff_sd.img && /tmp/op1_fw_sim_aiff /tmp/op1_fw_sim_aiff_sd.img /tmp/op1_fw_sim_take_0001.aif 2

target-check:
	$(CC) -std=c99 -fsyntax-only -DSDSPI_TARGET_BFIN -I . sdspi_bfin_hw.c
	$(CC) -std=c99 -fsyntax-only -I . sdspi_bfin_hw.c

clean:
	rm -f /tmp/test_op1_aiff_host /tmp/op1_fw_sim_aiff /tmp/test_sdspi_host /tmp/test_sdspi_bfin_host /tmp/test_op1_storage_host /tmp/test_op1_record_host /tmp/test_op1_sd_fs_host /tmp/test_op1_usb_fs_host /tmp/test_policy_multi_host
