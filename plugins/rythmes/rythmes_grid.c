/* rythmes — les 1488 barres : 62 styles × 24 variations, un masque par pas.
 *
 * La musique est décrite en clair dans `tools/op1rhythms.py` (une cellule par piste et par
 * squelette), et `rythmes_bars.h` en est la forme compilée : deux bits par pas, dans l'ordre
 * des pistes kick, snare, chat, ohat, clap, tom. Chaque ligne de texte fait 16 pas :
 *   x = frappe · X = frappe accentuée · o = note fantôme · . = silence
 * Le test hôte vérifie que chaque masque se relit en une ligne valide, que les 24 variations
 * d'un style sont distinctes et qu'elles tombent toutes sur le temps 1.
 *
 * Copyright (C) 2026 Azoth (projet OP-1). GPL-3.0-or-later avec la permission firmware OP-1.
 */
#include "rythmes_grid.h"
#include "rythmes_bars.h"      /* les 20 × 24 barres, engendrées par tools/op1rhythms.py */

const char *const rg_style_names[RG_STYLES] = {
    "HOUSE", "TECHNO", "HARDTECH", "MELODIC", "AFROHOUS",
    "AMAPIANO", "AFROBEAT", "DRILL", "TRAP", "PHONK",
    "JERSEY", "BAILE", "DEMBOW", "DANCEHAL", "DNB",
    "JUNGLE", "UKGAR", "BREAK", "BOOMBAP", "DISCO",
    "CHIHOUSE", "DEEP", "TECHH", "MINIMAL", "ACID",
    "DETROIT", "PHILLY", "BALTIMOR", "GHETTO", "FOOTWORK",
    "UKFUNK", "MOOMBAH", "GUARACHA", "AFRODRILL", "NYDRILL",
    "HYPERPOP", "LOFI", "TRIPHOP", "BIGBEAT", "ELECTRO",
    "AMEN", "FUNKYDR",
    "GO-GO", "FUNK44", "SOUL", "CUMBIA", "SALSA",
    "MERENGUE", "SAMBA", "BOSSA", "SOCA", "KUDURO",
    "ZOUK", "COUPE", "HARDTEKK", "SCHRANZ", "TRANCE",
    "RIDDIM", "TRAPEDM", "LATINTRAP", "AFROSWING", "IDM",
};

/* Dispositions des kits, positions comptées depuis 0 sur les 24 pads de la machine.
 * L'ordre des colonnes est celui des pistes : kick, snare, chat, ohat, clap, tom. */
const uint8_t rg_map_pads[RG_MAPS][RG_ROWS] = {
    [RG_MAP_STOCK] = {0, 2, 8, 10, 5, 12},   /* kit d'usine : kick 1, snare 3, clap 6, hat 9, hat ouvert 11, tom 13 */
    [RG_MAP_PACKED] = {0, 1, 2, 3, 4, 5},    /* kit rangé à la suite depuis le premier pad */
};
const char *const rg_map_names[RG_MAPS] = {"STOCK", "PACKED"};

void rg_pad_preset(uint8_t pads[RG_ROWS], int map)
{
    if (!pads) return;
    if (map < 0 || map >= RG_MAPS) map = RG_MAP_STOCK;
    for (int row = 0; row < RG_ROWS; row += 1) pads[row] = rg_map_pads[map][row];
}

int rg_pad_of(const uint8_t pads[RG_ROWS], int row)
{
    if (!pads || row < 0 || row >= RG_ROWS) return 0;
    return pads[row] > 23 ? 23 : pads[row];
}

const char *const rg_row_names[RG_ROWS] = {"KICK", "SNARE", "CHAT", "OHAT", "CLAP", "TOM"};

void rg_pad_text(char *out, const uint8_t pads[RG_ROWS], int row)
{
    if (!out) return;
    const char *name = (row >= 0 && row < RG_ROWS) ? rg_row_names[row] : "--";
    while (*name) *out++ = *name++;
    *out++ = ' ';
    *out++ = 'P';
    *out++ = 'A';
    *out++ = 'D';
    *out++ = ' ';
    const int pad = (pads && row >= 0 && row < RG_ROWS) ? rg_pad_of(pads, row) + 1 : 1;
    if (pad >= 10) *out++ = (char)('0' + pad / 10);
    *out++ = (char)('0' + pad % 10);
    *out = 0;
}


/* Deux bits par pas, du pas 0 (bits 0-1) au pas 15 (bits 30-31). */
int rg_mask_of(const char *row, uint32_t *mask)
{
    uint32_t value = 0;
    if (!row) return 0;
    for (int step = 0; step < RG_STEPS; step += 1) {
        unsigned code;
        switch (row[step]) {
        case 'X': code = 3; break;
        case 'x': code = 2; break;
        case 'o': code = 1; break;
        case '.': code = 0; break;
        default: return 0;            /* caractère inconnu : ligne refusée, pas devinée */
        }
        value |= (uint32_t)code << (step * 2);
    }
    if (row[RG_STEPS] != 0) return 0;  /* ligne plus longue que 16 : refusée aussi */
    *mask = value;
    return 1;
}

void rg_row_text(uint32_t mask, char *out)
{
    static const char glyph[4] = { '.', 'o', 'x', 'X' };
    for (int step = 0; step < RG_STEPS; step += 1) out[step] = glyph[(mask >> (step * 2)) & 3u];
    out[RG_STEPS] = 0;
}

int rg_velocity(uint32_t mask, int step)
{
    if (step < 0 || step >= RG_STEPS) return 0;
    switch ((mask >> (step * 2)) & 3u) {
    case 3: return 127;
    case 2: return 100;
    case 1: return 60;
    default: return 0;
    }
}

int rg_fold(rg_bar *bar, int style, int variation)
{
    if (!bar || style < 0 || style >= RG_STYLES || variation < 0 || variation >= RG_VARS) return 0;
    for (int row = 0; row < RG_ROWS; row += 1) bar->mask[row] = rg_bars[style][variation][row];
    return 1;
}

/* 24 touches, une barre par touche. Hors de là, le clavier garde son rôle (notes, MIDI). */
int rg_variation_of_key(int key)
{
    return key >= 0 && key < RG_VARS ? key : -1;
}

/* Le potentiomètre : on ajoute delta, on ramène dans 0..RG_STYLES-1 par pas de un. */
int rg_style_step(int style, int delta)
{
    int next = (style + delta) % RG_STYLES;
    return next < 0 ? next + RG_STYLES : next;
}

int rg_swing_ticks(int step, int swing)
{
    if (swing <= 0) return 0;
    if (swing > 100) swing = 100;
    /* Seules les doubles-croches paires sont « droites » : le swing retarde les impaires,
     * au plus d'une demi-double-croche (12 ticks sur 24), soit 100 % = croches pointées. */
    if ((step & 1) == 0) return 0;
    return (swing * 12 + 50) / 100;
}

void rg_fill(rg_bar *bar, int fills, uint32_t seed)
{
    if (!bar || fills <= 0) return;
    if (fills > 3) fills = 3;
    uint32_t state = seed ? seed : 0x9E3779B9u;
    const int from = fills >= 3 ? 8 : 12;      /* plus le fill est fort, plus il commence tôt */
    for (int step = from; step < RG_STEPS; step += 1) {
        state ^= state << 13; state ^= state >> 17; state ^= state << 5;
        /* Densité : 1 pas sur 4 au plus léger, 3 sur 4 au plus fort ; le pas 15 est toujours tenu. */
        const unsigned threshold = (unsigned)(4 - fills);
        if (step == RG_STEPS - 1 || (state >> 8) % 4u < threshold) {
            const int row = ((state >> 16) & 1u) ? RG_LOW : RG_SNARE;
            const int shift = step * 2;
            bar->mask[row] |= 2u << shift;
            bar->mask[row] &= ~(1u << shift);   /* frappe franche, jamais un fantôme */
        }
    }
}

int rg_hits(const rg_bar *bar)
{
    int hits = 0;
    if (!bar) return 0;
    for (int row = 0; row < RG_ROWS; row += 1)
        for (int step = 0; step < RG_STEPS; step += 1)
            if (rg_velocity(bar->mask[row], step)) hits += 1;
    return hits;
}

int rg_style_ok(int style)
{
    if (style < 0 || style >= RG_STYLES) return 0;
    rg_bar bars[RG_VARS];
    for (int variation = 0; variation < RG_VARS; variation += 1) {
        if (!rg_fold(&bars[variation], style, variation)) return 0;
        if (rg_hits(&bars[variation]) < 2) return 0;      /* une barre vide n'est pas une variation */
        for (int other = 0; other < variation; other += 1) {
            int same = 1;
            for (int row = 0; row < RG_ROWS; row += 1)
                if (bars[variation].mask[row] != bars[other].mask[row]) same = 0;
            if (same) return 0;                            /* deux variations identiques = une seule */
        }
    }
    return 1;
}
