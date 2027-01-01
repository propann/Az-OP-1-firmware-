#!/usr/bin/env python3
import os
import tempfile
import unittest

from tools.proto_spi_sd import Fat16, SpiSdCard, make_fat16_image


class ProtoSpiSdTests(unittest.TestCase):
    def test_sd_spi_init_and_blocks(self):
        with tempfile.TemporaryDirectory() as d:
            img = os.path.join(d, "sd.img")
            make_fat16_image(img, 16)
            card = SpiSdCard(img)
            card.init_spi()
            assert card.initialized
            boot = card.read_block(0)
            assert boot[510:512] == b"\x55\xaa"
            payload = bytes(range(256)) * 2
            card.write_block(2048, payload)
            assert card.read_block(2048) == payload
            assert card.read_block(0) == boot

    def test_fat16_write_then_read(self):
        with tempfile.TemporaryDirectory() as d:
            img = os.path.join(d, "fat.img")
            make_fat16_image(img, 16)
            fat = Fat16(img)
            content = b"OP1-SD-OK\n" * 100
            fat.write_file("HELLO.TXT", content)
            assert fat.read_file("HELLO.TXT") == content


if __name__ == "__main__":
    unittest.main()
