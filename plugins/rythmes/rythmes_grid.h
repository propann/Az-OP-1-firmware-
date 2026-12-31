/* rythmes — grille rythmique : styles, variations, pas, swing, fills.
 *
 * Partie pure : aucune dépendance au firmware, aucun accès mémoire, compilable et testable sur
 * l'hôte (x86) comme sur le Blackfin. Le plugin (rythmes.c) ne fait que la lire et émettre des
 * notes ; c'est ici que vit la musique, donc c'est ici qu'on prouve.
 *
 * Copyright (C) 2026 Azoth (projet OP-1). GPL-3.0-or-later avec la permission firmware OP-1.
 */
#ifndef RYTHMES_GRID_H
#define RYTHMES_GRID_H

#include <stdint.h>

#define RG_STYLES 62
#define RG_VARS   24
#define RG_STEPS  16
#define RG_ROWS   6

/* Une ligne de pattern : 16 caractères, un par double-croche.
 *   'x' frappe, 'X' frappe accentuée, 'o' note fantôme, '.' silence.
 * Les 62 styles × 24 variations vivent dans `rythmes_bars.h`, engendré par
 * `tools/op1rhythms.py` depuis la description en clair de chaque style ; ici on ne garde
 * que les masques, deux bits par pas (12 Ko au lieu de 60 Ko de texte). */
enum { RG_KICK = 0, RG_SNARE, RG_CHAT, RG_OHAT, RG_CLAP, RG_LOW };

/* Barre repliée : deux bits par pas et par piste (0 silence, 1 fantôme, 2 frappe,
 * 3 accent), donc 32 bits par piste. Un simple booléen perdrait les accents. */
typedef struct {
    uint32_t mask[RG_ROWS];
} rg_bar;

extern const char *const rg_style_names[RG_STYLES];

/* Dispositions connues des kits (position de la piste, comptée depuis 0 sur les 24 pads) :
 * STOCK = kit d'usine de la machine (kick 1, snare 3, clap 6, hat 9, hat ouvert 11, tom 13),
 * PACKED = kit dont les échantillons sont rangés à la suite depuis le premier pad. Un kit
 * communautaire tombe presque toujours dans l'une des deux ; l'écart (`offset`) sert au reste. */
#define RG_MAPS 2
enum { RG_MAP_STOCK = 0, RG_MAP_PACKED = 1 };
extern const uint8_t rg_map_pads[RG_MAPS][RG_ROWS];
extern const char *const rg_map_names[RG_MAPS];

/* Remplit une table de six pads depuis une disposition connue (STOCK ou PACKED).
 * C'est le point de départ : ensuite chaque ligne se règle sur le kit, une par une. */
void rg_pad_preset(uint8_t pads[RG_ROWS], int map);

/* Pad visé par une ligne : la valeur écrite, bornée aux 24 pads de la machine. */
int rg_pad_of(const uint8_t pads[RG_ROWS], int row);

/* Nom court de la ligne (KICK, SNARE, CHAT, OHAT, CLAP, TOM), pour l'écran. */
extern const char *const rg_row_names[RG_ROWS];

/* Ligne d'écran du réglage courant : « KICK PAD 11 », pad compté à partir de 1
 * comme sur la machine. `row` hors bornes ou table absente donnent « -- PAD 1 ».
 * La composition du texte vit ici pour être testée sur l'hôte, pas dans l'écran. */
void rg_pad_text(char *out, const uint8_t pads[RG_ROWS], int row);

/* Copie la barre d'un style et d'une variation. Rend 0 hors bornes : jamais de devinette. */
int rg_fold(rg_bar *bar, int style, int variation);

/* Touche du clavier (code du player, 0..23) -> variation, ou -1 pour une autre touche.
 * Une touche = une barre : c'est le geste du plugin, et il vaut pour les 24 touches. */
int rg_variation_of_key(int key);

/* Le potentiomètre des styles : un cran de plus ou de moins, qui boucle dans 0..RG_STYLES-1.
 * C'est ce que tourne l'encodeur vert et ce que sautent les crans rapides (5 styles). */
int rg_style_step(int style, int delta);

/* Vitesse d'un pas pour une piste : 0 silence, 60 fantôme, 100 frappe, 127 accent. */
int rg_velocity(uint32_t mask, int step);

/* Retard de swing en ticks (24 ticks = une double-croche, 96 = une noire) :
 * seuls les pas impairs reculent, de 0 à 12 ticks pour un swing de 0 à 100 %. */
int rg_swing_ticks(int step, int swing);

/* Une ligne de 16 caractères vers un masque. Rend 1, ou 0 si la ligne est invalide
 * (longueur, caractère inconnu) : une ligne vide est valide, c'est un masque nul. */
int rg_mask_of(const char *row, uint32_t *mask);

/* Rend la ligne lisible (16 caractères, '.' remis) : la relecture doit redonner
 * exactement le texte d'origine, sinon le repli perd de l'information. */
void rg_row_text(uint32_t mask, char *out);

/* Fills : ajoute, sur le dernier temps (pas 12..15), une descente toms/caisse
 * d'autant plus dense que `fills` est élevé (0 = aucun). Déterministe : même
 * graine, même barre. */
void rg_fill(rg_bar *bar, int fills, uint32_t seed);

/* Nombre de frappes d'une barre, toutes pistes : sert de contrôle (une barre
 * vide n'est pas une variation). */
int rg_hits(const rg_bar *bar);

/* Vrai si le style est complet : 4 variations non vides et deux à deux différentes. */
int rg_style_ok(int style);

#endif
