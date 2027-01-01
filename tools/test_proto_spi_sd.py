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


class StoragePolicyTests(unittest.TestCase):
    def test_sd_for_recordings_internal_for_sounds(self):
        from tools.proto_spi_sd import StoragePolicy, make_sd_image_layout
        with tempfile.TemporaryDirectory() as d:
            img = os.path.join(d, "sd.img")
            make_sd_image_layout(img, 16)
            pol = StoragePolicy()

            # la machine garde les sons en interne
            assert pol.internal_sound_logical("kick.aif") == "/yaffs2/user/audio/kick.aif"
            assert pol.internal_sound_file83("kick.aif").startswith("S_")
            # la SD ne recoit que des enregistrements
            assert pol.route_recording(True, 1) == "/sd/recordings/take_0001.aif"
            assert pol.route_recording(False, 1) is None

            fat = Fat16(img)
            payload = b"RIFF" + bytes(range(252)) + b"WAVEfmt " * 8
            fat.write_file(pol.sd_record_file83(1), payload)
            assert fat.read_file(pol.sd_record_file83(1)) == payload
            # aucun son interne ne fuite sur la SD dans ce routage
            with self.assertRaises(FileNotFoundError):
                fat.read_file(pol.internal_sound_file83("kick.aif"))
            # la SD reste lisible au niveau bloc via le modèle SPI
            card = SpiSdCard(img)
            card.init_spi()
            assert card.read_block(0)[510:512] == b"\x55\xaa"


class Fat16SubdirTests(unittest.TestCase):
    def test_recordings_subdir_write_read(self):
        from tools.proto_spi_sd import Fat16, make_sd_image_layout
        with tempfile.TemporaryDirectory() as d:
            img = os.path.join(d, "sd.img")
            make_sd_image_layout(img, 16)
            fat = Fat16(img)
            payload = b"RIFF" + bytes(range(200)) + b"WAVEfmt " * 4
            fat.write_file_path("/recordings/take_0001.aif", payload)
            assert fat.read_file_path("/recordings/take_0001.aif") == payload
            # le fichier n'est pas à la racine
            with self.assertRaises(FileNotFoundError):
                fat.read_file("TAKE_0001.WAV")


class MultiPathTests(unittest.TestCase):
    def test_sd_then_usb_then_none(self):
        from tools.proto_spi_sd import StoragePolicy
        p = StoragePolicy()
        assert p.route_recording_multi(True, True, 7) == "/sd/recordings/take_0007.aif"
        assert p.route_recording_multi(False, True, 7) == "/usb/recordings/take_0007.aif"
        assert p.route_recording_multi(False, False, 7) is None
