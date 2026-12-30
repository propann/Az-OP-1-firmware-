/* rythmes — tests de la grille, compilés et exécutés sur l'hôte (gcc), hors firmware.
 *
 * Ce qui est prouvé ici : les 32 barres sont bien formées, chaque style a quatre
 * variations réellement différentes, le repli est réversible, le swing tombe sur les
 * bons pas, les fills sont déterministes et les pads visent la bonne position du kit.
 *
 * Copyright (C) 2026 Azoth (projet OP-1). GPL-3.0-or-later avec la permission firmware OP-1.
 */
#include <stdio.h>
#include <string.h>

#include "rythmes_grid.h"

static int failures;
static int checks;

static void check(int ok, const char *what, const char *detail)
{
    checks += 1;
    if (!ok) {
        failures += 1;
        printf("ECHEC  %s%s%s\n", what, detail ? " : " : "", detail ? detail : "");
    }
}

/* Mode « grille » : imprime les 32 barres telles qu'elles sonnent, pour la documentation
 * et pour l'œil. Aucun contrôle n'est sauté : c'est un mode de lecture, pas un test. */
static void print_grids(void)
{
    static const char *const labels[RG_ROWS] = {"kick ", "snare", "chat ", "ohat ", "clap ", "tom  "};
    int total = 0, bars = 0;
    for (int style = 0; style < RG_STYLES; style += 1) {
        for (int variation = 0; variation < RG_VARS; variation += 1) {
            rg_bar bar;
            if (!rg_fold(&bar, style, variation)) continue;
            total += rg_hits(&bar);
            bars += 1;
            printf("\n%s %c\n", rg_style_names[style], (char)('A' + variation));
            for (int row = 0; row < RG_ROWS; row += 1) {
                char line[RG_STEPS + 1];
                rg_row_text(bar.mask[row], line);
                printf("  %s |%s|\n", labels[row], line);
            }
        }
    }
    printf("\n%d barres, %d frappes ecrites\n", bars, total);
}

int main(int argc, char **argv)
{
    if (argc > 1 && strcmp(argv[1], "--grid") == 0) {
        print_grids();
        return 0;
    }

    /* 1. Les huit styles existent et sont complets. */
    for (int style = 0; style < RG_STYLES; style += 1) {
        char detail[64];
        snprintf(detail, sizeof detail, "%s", rg_style_names[style]);
        check(rg_style_ok(style), "style complet (4 variations non vides et distinctes)", detail);
    }

    /* 2. Chaque ligne fait exactement 16 caractères et ne contient que x X o . */
    for (int style = 0; style < RG_STYLES; style += 1)
        for (int variation = 0; variation < RG_VARS; variation += 1)
            for (int row = 0; row < RG_ROWS; row += 1) {
                const char *line = rg_patterns[style][variation].row[row];
                uint32_t mask;
                char detail[96];
                snprintf(detail, sizeof detail, "%s/%d piste %d (%zu car.)", rg_style_names[style], variation,
                         row, strlen(line));
                check(rg_mask_of(line, &mask) == 1, "ligne de 16 caracteres valides", detail);
            }

    /* 3. Le repli est réversible : la relecture redonne le texte d'origine. */
    for (int style = 0; style < RG_STYLES; style += 1)
        for (int variation = 0; variation < RG_VARS; variation += 1)
            for (int row = 0; row < RG_ROWS; row += 1) {
                uint32_t mask;
                char back[RG_STEPS + 1];
                const char *line = rg_patterns[style][variation].row[row];
                rg_mask_of(line, &mask);
                rg_row_text(mask, back);
                check(strcmp(back, line) == 0, "relecture identique au texte ecrit", line);
            }

    /* 4. Chaque barre a un kick sur le temps 1 : le repère d'un rythme dansable. */
    for (int style = 0; style < RG_STYLES; style += 1)
        for (int variation = 0; variation < RG_VARS; variation += 1) {
            rg_bar bar;
            check(rg_fold(&bar, style, variation), "repli de la barre", rg_style_names[style]);
            check(rg_velocity(bar.mask[RG_KICK], 0) > 0, "kick sur le premier temps", rg_style_names[style]);
        }

    /* 5. Accents et fantômes gardés : TECHNO/C a un accent sur chaque temps,
     *    FUNK/B a des accents, TRAP/A pas un accent (16e plats). */
    {
        rg_bar bar;
        rg_fold(&bar, 1, 2);
        int accents = 0;
        for (int step = 0; step < RG_STEPS; step += 1) if (rg_velocity(bar.mask[RG_CHAT], step) == 127) accents += 1;
        check(accents == 4, "TECHNO/C : un accent de charleston par temps", NULL);

        rg_fold(&bar, 2, 1);
        int ghost = 0;
        for (int step = 0; step < RG_STEPS; step += 1) if (rg_velocity(bar.mask[RG_SNARE], step) == 60) ghost += 1;
        check(ghost == 1, "FUNK/B : une note fantome de caisse claire", NULL);

        rg_fold(&bar, 3, 3);
        int flat = 0;
        for (int step = 0; step < RG_STEPS; step += 1)
            if ((bar.mask[RG_CHAT] >> (step * 2)) & 3u) {
                if (((bar.mask[RG_CHAT] >> (step * 2)) & 3u) != 2) flat = 1;
            }
        check(flat == 0, "TRAP/D : charleston en doubles-croches non accentuees", NULL);
    }

    /* 6. Swing : rien sur les pas pairs, 12 ticks au maximum sur les impairs. */
    check(rg_swing_ticks(3, 0) == 0, "swing 0 : aucun retard", NULL);
    check(rg_swing_ticks(2, 60) == 0, "swing : les pas pairs ne bougent pas", NULL);
    check(rg_swing_ticks(3, 50) == 6, "swing 50 % : 6 ticks sur 24", NULL);
    check(rg_swing_ticks(1, 100) == 12, "swing 100 % : une demi-double-croche", NULL);
    check(rg_swing_ticks(1, 400) == 12, "swing au-dela de 100 % : borne", NULL);

    /* 7. Fills : rien a 0, au moins une frappe ajoutee, et deterministes. */
    {
        rg_bar base, one, two;
        rg_fold(&base, 0, 0);
        one = base; two = base;
        rg_fill(&one, 0, 1234);
        check(memcmp(&one, &base, sizeof base) == 0, "fills 0 : la barre ne change pas", NULL);

        one = base; two = base;
        rg_fill(&one, 2, 1234);
        rg_fill(&two, 2, 1234);
        check(rg_hits(&one) > rg_hits(&base), "fils > 0 : au moins une frappe en plus", NULL);
        check(memcmp(&one, &two, sizeof one) == 0, "fils : meme graine, meme barre", NULL);
        check(rg_velocity(one.mask[RG_LOW], 15) > 0 || rg_velocity(one.mask[RG_SNARE], 15) > 0,
              "fils : le dernier pas est tenu", NULL);

        rg_bar three;
        three = base;
        rg_fill(&three, 3, 1234);
        check(rg_hits(&three) >= rg_hits(&one), "fils fort : au moins aussi dense que le moyen", NULL);
    }

    /* 8. Les dispositions de kits : usine (kick 1, snare 3, clap 6, hat 9, hat ouvert 11,
     *    tom 13) et kit rangé à la suite, plus le décalage et la borne des 24 pads. */
    check(rg_pad_of(RG_KICK, RG_MAP_STOCK, 0) == 0, "stock : kick sur le pad 1", NULL);
    check(rg_pad_of(RG_SNARE, RG_MAP_STOCK, 0) == 2, "stock : snare sur le pad 3", NULL);
    check(rg_pad_of(RG_CLAP, RG_MAP_STOCK, 0) == 5, "stock : clap sur le pad 6", NULL);
    check(rg_pad_of(RG_CHAT, RG_MAP_STOCK, 0) == 8, "stock : hat ferme sur le pad 9", NULL);
    check(rg_pad_of(RG_OHAT, RG_MAP_STOCK, 0) == 10, "stock : hat ouvert sur le pad 11", NULL);
    check(rg_pad_of(RG_LOW, RG_MAP_STOCK, 0) == 12, "stock : tom bas sur le pad 13", NULL);
    for (int row = 0; row < RG_ROWS; row += 1)
        check(rg_pad_of(row, RG_MAP_PACKED, 0) == row, "packed : une piste par pad depuis le premier", NULL);
    check(rg_pad_of(RG_KICK, RG_MAP_STOCK, 3) == 3, "offset 3 : le kick monte de trois pads", NULL);
    check(rg_pad_of(RG_LOW, RG_MAP_STOCK, 11) == 23, "offset 11 : le tom bas est borne au pad 24", NULL);
    check(rg_pad_of(RG_KICK, 99, 0) == 0, "disposition inconnue : stock, pas de devinette", NULL);
    check(rg_pad_of(RG_LOW, RG_MAP_STOCK, 99) == 23, "offset hors bornes : borne a 11", NULL);

    /* 9. Hors bornes : refuse, ne devine pas. */
    {
        rg_bar bar;
        check(rg_fold(&bar, -1, 0) == 0, "style -1 refuse", NULL);
        check(rg_fold(&bar, RG_STYLES, 0) == 0, "style hors liste refuse", NULL);
        check(rg_fold(&bar, 0, RG_VARS) == 0, "variation hors liste refusee", NULL);
        uint32_t mask;
        check(rg_mask_of("x...x", &mask) == 0, "ligne trop courte refusee", NULL);
        check(rg_mask_of("x...x...x...x..z", &mask) == 0, "caractere inconnu refuse", NULL);
    }

    printf("%d controles, %d echecs\n", checks, failures);
    return failures ? 1 : 0;
}
