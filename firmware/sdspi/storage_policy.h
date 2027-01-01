#pragma once
#include <stddef.h>
#define POLICY_INTERNAL_ROOT "/yaffs2"
#define POLICY_SD_ROOT "/sd"
int policy_sound_logical(char *dst, size_t n, const char *name);      /* /disk/content/audio/<name> */
int policy_record_logical(char *dst, size_t n, unsigned take);     /* /sd/recordings/take_XXXX.aif */
/* renvoie 0 si SD presente (chemin ecrit), 1 si pas de SD (pas d'enregistrement) */
int policy_route_recording(char *dst, size_t n, int sd_present, unsigned take);

int policy_record_logical_root(char *dst, size_t n, const char *root, unsigned take);
/* 0 = chemin rempli : /sd si SD, sinon /usb si USB, sinon 1 = aucun stockage dispo */
int policy_route_recording_multi(char *dst, size_t n, int sd_present, int usb_present, unsigned take);
