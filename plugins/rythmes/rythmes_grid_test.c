/* rythmes — tests de la grille, compilés et exécutés sur l'hôte (gcc), hors firmware.
 *
 * Ce qui est prouvé ici : les 62 styles × 24 variations (1 488 barres) sont bien formées,
 * chaque style a 24 barres réellement différentes, une touche du clavier vaut une barre,
 * la relecture d'un masque redonne une ligne valide, le swing tombe sur les bons pas, les
 * fills sont déterministes et les pads visent la bonne position du kit.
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

/* Mode « grille » : imprime les 1 488 barres telles qu'elles sonnent, pour la documentation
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

    /* 1. Les 62 styles existent et sont complets : 24 variations non vides et distinctes. */
    for (int style = 0; style < RG_STYLES; style += 1) {
        char detail[64];
        snprintf(detail, sizeof detail, "%s", rg_style_names[style]);
        check(rg_style_ok(style), "style complet (24 variations non vides et distinctes)", detail);
    }

    /* 2. Chaque piste se relit en une ligne de 16 caracteres valides (x X o .). */
    for (int style = 0; style < RG_STYLES; style += 1)
        for (int variation = 0; variation < RG_VARS; variation += 1) {
            rg_bar bar;
            if (!rg_fold(&bar, style, variation)) { check(0, "repli de la barre", rg_style_names[style]); continue; }
            for (int row = 0; row < RG_ROWS; row += 1) {
                char line[RG_STEPS + 1];
                char detail[96];
                uint32_t back = 0;
                rg_row_text(bar.mask[row], line);
                snprintf(detail, sizeof detail, "%s/%d piste %d", rg_style_names[style], variation, row);
                check(strlen(line) == RG_STEPS, "ligne de 16 caracteres", detail);
                check(rg_mask_of(line, &back) == 1, "ligne relue valide", detail);
                check(back == bar.mask[row], "relecture identique au masque", detail);
            }
        }

    /* 3. Une touche du clavier (0..23) vaut une barre, et rien d'autre. */
    {
        int ok = 1;
        for (int key = 0; key < RG_VARS; key += 1) if (rg_variation_of_key(key) != key) ok = 0;
        check(ok, "les 24 touches du clavier tombent sur les 24 variations", NULL);
        check(rg_variation_of_key(-1) == -1, "touche -1 : laissee au clavier", NULL);
        check(rg_variation_of_key(RG_VARS) == -1, "touche au-dela du clavier : laissee", NULL);
        check(RG_VARS == 24, "24 variations par style, comme de touches", NULL);
        check(RG_STYLES == 62, "62 styles", NULL);
        int names = 1;
        for (int a = 0; a < RG_STYLES; a += 1) {
            if (!rg_style_names[a] || !rg_style_names[a][0]) names = 0;
            for (int b = 0; b < a; b += 1)
                if (strcmp(rg_style_names[a], rg_style_names[b]) == 0) names = 0;
        }
        check(names, "62 noms de styles, non vides et distincts", NULL);
    }

    /* 3 bis. Le potentiomètre des styles : un cran, ça boucle ; cinq crans, aussi. */
    {
        check(rg_style_step(0, 1) == 1, "cran suivant", NULL);
        check(rg_style_step(RG_STYLES - 1, 1) == 0, "le dernier style boucle sur le premier", NULL);
        check(rg_style_step(0, -1) == RG_STYLES - 1, "cran precedent : boucle par la fin", NULL);
        check(rg_style_step(20, 5) == 25, "gros cran +5", NULL);
        check(rg_style_step(RG_STYLES - 2, 5) == 3, "gros cran +5 qui boucle", NULL);
        check(rg_style_step(2, -5) == RG_STYLES - 3, "gros cran -5 qui boucle", NULL);
        check(rg_style_step(7, 0) == 7, "sans cran, rien ne bouge", NULL);
        int ok = 1;
        for (int style = 0; style < RG_STYLES; style += 1) {
            const int next = rg_style_step(style, 1);
            if (next < 0 || next >= RG_STYLES || next == style) ok = 0;
        }
        check(ok, "chaque cran reste dans la bibliotheque et change de style", NULL);
    }

    /* 4. Chaque barre a un kick sur le temps 1 : le repère d'un rythme dansable. */
    for (int style = 0; style < RG_STYLES; style += 1)
        for (int variation = 0; variation < RG_VARS; variation += 1) {
            rg_bar bar;
            check(rg_fold(&bar, style, variation), "repli de la barre", rg_style_names[style]);
            check(rg_velocity(bar.mask[RG_KICK], 0) > 0, "kick sur le premier temps", rg_style_names[style]);
        }

    /* 5. Accents et fantomes : le temps 1 est accentue, la caisse claire et le clap aussi,
     *    les fantomes existent, et une couche dense ne melange pas les deux. */
    {
        int kick_accent = 1, backbeat = 1, ghosts = 0;
        for (int style = 0; style < RG_STYLES; style += 1)
            for (int variation = 0; variation < RG_VARS; variation += 1) {
                rg_bar bar;
                rg_fold(&bar, style, variation);
                if (rg_velocity(bar.mask[RG_KICK], 0) != 127) kick_accent = 0;
                for (int step = 0; step < RG_STEPS; step += 1) {
                    if (rg_velocity(bar.mask[RG_SNARE], step) == 60) ghosts += 1;
                    if (rg_velocity(bar.mask[RG_CLAP], step) == 60) ghosts += 1;
                }
                /* Un contretemps est soit accentue (frappe), soit une note fantome assume : jamais une
                 * frappe molle. C'est la difference entre un backbeat et un clic. */
                const int snare4 = rg_velocity(bar.mask[RG_SNARE], 4);
                const int clap12 = rg_velocity(bar.mask[RG_CLAP], 12);
                if (snare4 == 100 || clap12 == 100) backbeat = 0;
            }
        check(kick_accent, "le temps 1 est accentue dans les 1 488 barres", NULL);
        check(backbeat, "les contretemps de caisse claire et de clap sont accentues", NULL);
        check(ghosts > 0, "les notes fantomes existent dans la bibliotheque", NULL);

        rg_bar bar;
        rg_fold(&bar, 1, 2);            /* TECHNO / C : charleston dense */
        int flat = 1;
        for (int step = 0; step < RG_STEPS; step += 1) {
            const int velocity = rg_velocity(bar.mask[RG_CHAT], step);
            if (velocity && velocity != 100 && velocity != 127) flat = 0;
        }
        check(flat, "TECHNO/C : charleston dense sans fantome", NULL);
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

    /* 8. Les pads : deux dispositions de départ, une table réglable, la borne des 24 pads. */
    {
        uint8_t pads[RG_ROWS];
        rg_pad_preset(pads, RG_MAP_STOCK);
        check(rg_pad_of(pads, RG_KICK) == 0, "stock : grosse caisse sur le pad 1", NULL);
        check(rg_pad_of(pads, RG_SNARE) == 2, "stock : caisse claire sur le pad 3", NULL);
        check(rg_pad_of(pads, RG_CLAP) == 5, "stock : clap sur le pad 6", NULL);
        check(rg_pad_of(pads, RG_CHAT) == 8, "stock : charleston ferme sur le pad 9", NULL);
        check(rg_pad_of(pads, RG_OHAT) == 10, "stock : charleston ouvert sur le pad 11", NULL);
        check(rg_pad_of(pads, RG_LOW) == 12, "stock : tom bas sur le pad 13", NULL);

        rg_pad_preset(pads, RG_MAP_PACKED);
        for (int row = 0; row < RG_ROWS; row += 1)
            check(rg_pad_of(pads, row) == row, "packed : une ligne par pad depuis le premier", NULL);

        rg_pad_preset(pads, 99);            /* disposition inconnue : stock, pas de devinette */
        check(rg_pad_of(pads, RG_KICK) == 0, "disposition inconnue : retombe sur stock", NULL);

        /* Table réglée à la main : c'est ce que fait la convention par kit. */
        const uint8_t boombap2[RG_ROWS] = {10, 23, 11, 18, 12, 1};   /* pads comptés depuis 0 */
        check(rg_pad_of(boombap2, RG_KICK) == 10, "table reglee : kick au pad 11", NULL);
        check(rg_pad_of(boombap2, RG_SNARE) == 23, "table reglee : snare au pad 24", NULL);

        const uint8_t hors[RG_ROWS] = {0, 2, 8, 10, 5, 200};
        check(rg_pad_of(hors, RG_LOW) == 23, "pad hors bornes : borne a 24", NULL);
        check(rg_pad_of(NULL, RG_KICK) == 0, "table absente : zero, pas de plantage", NULL);
        check(rg_pad_of(hors, 99) == 0, "ligne hors bornes : zero", NULL);

        /* Ce que l'ecran ecrit : nom de la ligne et pad compte a partir de 1. */
        char txt[24];
        rg_pad_text(txt, boombap2, RG_KICK);
        check(strcmp(txt, "KICK PAD 11") == 0, "ecran : ligne kick, pad 11", txt);
        rg_pad_text(txt, boombap2, RG_SNARE);
        check(strcmp(txt, "SNARE PAD 24") == 0, "ecran : ligne snare, pad 24", txt);
        rg_pad_text(txt, boombap2, RG_LOW);
        check(strcmp(txt, "TOM PAD 2") == 0, "ecran : ligne tom, pad 2 (un chiffre)", txt);
        rg_pad_text(txt, hors, RG_OHAT);
        check(strcmp(txt, "OHAT PAD 11") == 0, "ecran : charleston ouvert, pad 11", txt);
        rg_pad_text(txt, hors, RG_LOW);
        check(strcmp(txt, "TOM PAD 24") == 0, "ecran : pad hors bornes borne a 24", txt);
        rg_pad_text(txt, boombap2, RG_ROWS);
        check(strcmp(txt, "-- PAD 1") == 0, "ecran : ligne hors bornes, pas de plantage", txt);
        rg_pad_text(txt, NULL, RG_CLAP);
        check(strcmp(txt, "CLAP PAD 1") == 0, "ecran : table absente, pad 1", txt);
        rg_pad_text(NULL, boombap2, RG_KICK);      /* ne doit rien faire, ni planter */
        for (int row = 0; row < RG_ROWS; row += 1)
            check(rg_row_names[row][0] != 0, "chaque ligne a un nom", rg_row_names[row]);
    }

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
