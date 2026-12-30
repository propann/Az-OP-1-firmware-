/* rythmes — les 32 barres : 8 styles × 4 variations, écrites en clair.
 *
 * Chaque ligne fait exactement 16 caractères, un par double-croche :
 *   x = frappe · X = frappe accentuée · o = note fantôme · . = silence
 * Le repli en masques est fait au démarrage (rg_fold) : une seule source de vérité,
 * lisible, et le test hôte vérifie que la relecture redonne le texte d'origine.
 *
 * Copyright (C) 2026 Azoth (projet OP-1). GPL-3.0-or-later avec la permission firmware OP-1.
 */
#include "rythmes_grid.h"

const char *const rg_style_names[RG_STYLES] = {
    "HOUSE", "TECHNO", "FUNK", "TRAP", "AFRO", "LATIN", "ELECTRO", "BREAK",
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

#define _ "................"

const rg_pattern rg_patterns[RG_STYLES][RG_VARS] = {
    /* ---------------- HOUSE ---------------- */
    {
        { { "x...x...x...x...", "................", "..x...x...x...x.", "....x.......x...", "....x.......x...", _ } },
        { { "x...x...x...x...", "................", ".x.x.x.x.x.x.x.x", "..x...x...x...x.", "....x.......x...", _ } },
        { { "x...x...x...x...", "................", "x.x.x.x.x.x.x.x.", "................", "....x.......x...", "..............x." } },
        { { "x..x..x...x..x..", "....x.......x...", "..x...x...x...x.", "....x.......x...", "................", _ } },
    },
    /* ---------------- TECHNO ---------------- */
    {
        { { "x...x...x...x...", "................", "x.x.x.x.x.x.x.x.", "..x...x...x...x.", "....x.......x...", _ } },
        { { "x...x...x...x...", "................", ".x.x.x.x.x.x.x.x", "................", "....x.......x...", _ } },
        { { "x...x...x...x...", "................", "XxxxXxxxXxxxXxxx", "....x.......x...", "....x.......x...", _ } },
        { { "x...x...x...x...", "................", "x.xxx.x.x.xxx.x.", "................", "....x.......x...", "........x.x....." } },
    },
    /* ---------------- FUNK ---------------- */
    {
        { { "x..x..x...x..x..", "....x..x..x.x...", "x.x.x.x.x.x.x.x.", "................", "............x...", _ } },
        { { "x.x...x..x...x..", "....x.o...x..x..", "xXxXxXxXxXxXxXxX", "..x.......x.....", _, _ } },
        { { "x.....x...x....x", "....x.......x..x", "x.xxx.x.x.xxx.x.", "................", _, _ } },
        { { "x..x..x...x..x..", "....x.o..ox..x..", "x.x.x.x.x.x.x.x.", "..........x.....", _, _ } },
    },
    /* ---------------- TRAP ---------------- */
    {
        { { "x.......x.x.....", "........x.......", "xxxxxxxxxxxxxxxx", "................", "........x.......", _ } },
        { { "x.....x...x.....", "........x.......", "x.xxx.xxx.xxx.xx", "...............x", _, _ } },
        { { "x..x....x..x....", "........x.......", "xxxxxxxxxxxxxxxx", "................", "................", "..............x." } },
        { { "x.......x...x...", "........x.......", "xxxxxxxxxxxxxxxx", "................", "................", _ } },
    },
    /* ---------------- AFRO ---------------- */
    {
        { { "x..x..x...x..x..", "................", "..x..x..x..x..x.", "................", "..x..x..x..x..x.", "....x......x...." } },
        { { "x...x..x..x.....", "................", ".x.x.x.x.x.x.x.x", "................", "................", "....x...x...x..." } },
        { { "x..x..x...x..x..", "................", "x.x.x.x.x.x.x.x.", "................", "................", "..x...x...x...x." } },
        { { "x.x..x....x.x...", "................", ".x..x..x.x..x..x", "................", "................", ".....x.....x...." } },
    },
    /* ---------------- LATIN ---------------- */
    {
        { { "x...x...x...x...", "................", "..x...x...x...x.", "................", "................", "x..x..x...x..x.." } },
        { { "x..x..x...x..x..", "................", "x.x.x.x.x.x.x.x.", "................", "....x.......x...", "..x..x..x..x..x." } },
        { { "x...x...x...x...", "................", ".x.x.x.x.x.x.x.x", "................", "................", "x.x.x.x.x.x.x.x." } },
        { { "x.....x...x.....", "................", "..x.x...x..x.x..", "................", "........x.......", "....x......x...." } },
    },
    /* ---------------- ELECTRO ---------------- */
    {
        { { "x...x...x...x...", "....x.......x...", "x.x.x.x.x.x.x.x.", "................", _, _ } },
        { { "x..x....x..x....", "....x.......x...", "xxxxxxxxxxxxxxxx", "....x.......x...", _, _ } },
        { { "x...x...x...x...", "....x.......x...", "..x...x...x...x.", "................", "................", "............x.x." } },
        { { "x.x.x...x...x.x.", "....x.......x...", "x.x.x.x.x.x.x.x.", "................", "......x.....x...", _ } },
    },
    /* ---------------- BREAK ---------------- */
    {
        { { "x.......x.x.....", "....x.....x.....", "x.x.x.x.x.x.x.x.", "..x.......x.....", _, _ } },
        { { "x.....x.x.......", "....x..x..x..x..", "xxxxxxxxxxxxxxxx", "................", _, _ } },
        { { "x..x......x.x...", "....x.......x.x.", "x.xxx.xxx.xxx.xx", "................", "................", "..............x." } },
        { { "x.......x..x....", "....x.o...x.....", "x.x.x.x.x.x.x.x.", "....x.......x...", _, _ } },
    },
};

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
    const rg_pattern *pattern = &rg_patterns[style][variation];
    for (int row = 0; row < RG_ROWS; row += 1) {
        uint32_t mask;
        if (!rg_mask_of(pattern->row[row], &mask)) return 0;
        bar->mask[row] = mask;
    }
    return 1;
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
