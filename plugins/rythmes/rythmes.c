/* rythmes — séquenceur de rythmes : 62 styles, 24 variations chacun, swing et fills.
 *
 * L'écran du séquenceur (slot 0x2D) montre le style, la variation, les quatre réglages et
 * la grille des 16 pas ; deux batteurs y battent la mesure (kick à gauche, caisse claire à
 * droite). Chaque touche du clavier choisit une barre (24 par style), les encodeurs règlent style, swing,
 * tenue et fills. Le tempo est celui de la machine : le player avance sur le tick du
 * séquenceur (96 par noire), donc un changement de BPM ou le transport de la bande
 * s'entendent tout de suite.
 *
 * Partie musicale : rythmes_grid.c (testé sur l'hôte). Ce fichier ne fait que du firmware.
 *
 * Copyright (C) 2026 Azoth (projet OP-1). GPL-3.0-or-later avec la permission firmware OP-1.
 */
#include "../../op1_feature_seq.h"
#include "../../seq/seq_text.h"
#include "rythmes_grid.h"

#define RG_MODES 2           /* 0 synthèse, 1 batterie : chaque mode son propre état */
#define RG_TICKS 24          /* ticks par double-croche (96 par noire) */

typedef struct {
    uint8_t style, variation, swing, gate, fills, latch, running;
    uint8_t step, tick;
    uint8_t pads[RG_ROWS];           /* un pad par ligne : la convention de frappe, réglée sur le kit */
    uint8_t row;                     /* ligne en cours de réglage, affichée à l'écran */
    int16_t id[RG_ROWS];
} rg_state;

static rg_state st[RG_MODES];
static rg_bar bars[RG_MODES];
static int built[RG_MODES];

#ifdef OP1_HOST
static int host_mode;
#define MODE() host_mode
#define DRUM_OCT() 0
#else
#define MODE() (*(volatile int *)0x01DE4C40 == 1)
/* octave clavier du slot batterie courant, comme kn_seq.c */
#define DRUM_OCT() (((const int *)0x01DFE500)[*(volatile int *)0xFF8016D8 & 7])
#endif

static void silence(rg_state *s)
{
    for (int row = 0; row < RG_ROWS; row += 1) {
#ifndef OP1_HOST
        if (s->id[row] >= 0) op1_seq_note_off(s->id[row]);
#endif
        s->id[row] = -1;
    }
}

static void stop(rg_state *s)
{
    silence(s);
    s->running = 0;
    s->step = 0;
    s->tick = 0;
}

/* Replie la barre du style et de la variation demandés. Une barre refusée (fichier
 * abîmé) ne laisse rien jouer : on ne devine pas un rythme. */
static int select_bar(int mode, int style, int variation)
{
    rg_state *s = &st[mode];
    if (!rg_fold(&bars[mode], style, variation)) {
        built[mode] = 0;
        return 0;
    }
    built[mode] = 1;
    s->style = (uint8_t)style;
    s->variation = (uint8_t)variation;
    return 1;
}

static void ensure(int mode)
{
    if (!built[mode]) {
        st[mode].swing = 50;
        st[mode].gate = 70;
        st[mode].fills = 0;
        st[mode].latch = 1;
        rg_pad_preset(st[mode].pads, RG_MAP_STOCK);
        st[mode].row = 0;
        for (int row = 0; row < RG_ROWS; row += 1) st[mode].id[row] = -1;
        select_bar(mode, st[mode].style, st[mode].variation);
    }
}

/* Un pas de la grille : une note par piste qui frappe. */
static void play_step(int mode, rg_state *s)
{
#ifndef OP1_HOST
    for (int row = 0; row < RG_ROWS; row += 1) {
        const int velocity = rg_velocity(bars[mode].mask[row], s->step);
        if (!velocity) continue;
        if (s->id[row] >= 0) op1_seq_note_off(s->id[row]);
        if (mode) {
            const int pad = rg_pad_of(s->pads, row);
            s->id[row] = (int16_t)op1_seq_note_on(1, pad + 0x35 + 12 * DRUM_OCT(), pad, velocity);
        } else {
            /* En mode synthèse, la même grille joue une pentatonique : chaque piste a sa hauteur. */
            static const uint8_t degree[RG_ROWS] = {0, 7, 4, 9, 2, 5};
            s->id[row] = (int16_t)op1_seq_note_on(0, 0x35 + degree[row] + (s->variation & 3), row, velocity);
        }
    }
#else
    (void)mode; (void)s;
#endif
}

/* ---- player : la vtable d'un séquenceur R246 ({adj, fn}, +0x14 down, +0x1c up, +0x24 reset,
 * +0x2c tick, +0x3c stop) ---- */
static int down(void *self, int key)
{
    (void)self;
    /* En mode batterie, une touche = une barre, sur les 24 touches du clavier : c'est le geste
     * demandé. Le player reçoit l'index de touche 0..23 (op1_feature_seq.h), pas le code du
     * KeyHandler. En mode synthèse on ne prend rien : le clavier y joue les notes du kit, et le
     * séquenceur continue sa barre — voler 24 touches pour changer de variation y serait gratuit. */
    const int mode = MODE();
    if (mode != 1) return 0;
    const int variation = rg_variation_of_key(key);
    if (variation < 0) return 0;
    ensure(mode);
    if (!select_bar(mode, st[mode].style, variation)) return 0;
    stop(&st[mode]);
    st[mode].running = 1;
    return 1;
}

static int up(void *self, int key)
{
    (void)self;
    if (MODE() != 1 || rg_variation_of_key(key) < 0) return 0;
    const int mode = MODE();
    if (!st[mode].latch) stop(&st[mode]);
    return 1;
}

static int nop(void *self) { (void)self; return 0; }

static void reset(void *self)
{
    (void)self;
    for (int mode = 0; mode < RG_MODES; mode += 1) stop(&st[mode]);
}

static void tick(void *self, int n)
{
    (void)self; (void)n;
    const int mode = MODE();
    rg_state *s = &st[mode];
    if (!s->running) return;
    /* Le swing retarde les doubles-croches impaires : le pas part à son tick, pas avant. */
    if (s->tick == rg_swing_ticks(s->step, s->swing)) play_step(mode, s);
    if (s->tick >= (s->gate * RG_TICKS) / 100 && s->step < RG_STEPS) silence(s);
    s->tick += 1;
    if (s->tick >= RG_TICKS) {
        s->tick = 0;
        s->step = (uint8_t)((s->step + 1) & (RG_STEPS - 1));
    }
}

static void all_stop(void *self)
{
    (void)self;
    for (int mode = 0; mode < RG_MODES; mode += 1) stop(&st[mode]);
}

static const uint32_t vt[16] = {0, 0, 0, (uint32_t)nop, 0, (uint32_t)down, 0, (uint32_t)up, 0, (uint32_t)reset,
                                0, (uint32_t)tick, 0, (uint32_t)nop, 0, (uint32_t)all_stop};
static struct { const uint32_t *vt; uint32_t pad[7]; } player = {vt, {0}};

/* ---- réglages : ce qui suit l'utilisateur d'un boot à l'autre (l'accord de style compris) ---- */
static int serialize(int mode, char *out, int n)
{
    const rg_state *s = &st[mode];
    /* Version 3 : les six pads réglés (la convention de frappe). Les versions 1 et 2 se relisent
     * encore : 1 donne les valeurs d'usine, 2 donne la disposition et l'écart appliqués à la table. */
    int v[14];
    v[0] = 3;
    v[1] = s->style;
    v[2] = s->variation;
    v[3] = s->swing;
    v[4] = s->gate;
    v[5] = s->fills;
    v[6] = s->latch;
    v[7] = s->row;
    for (int row = 0; row < RG_ROWS; row += 1) v[8 + row] = s->pads[row];
    return sq_join(out, n, v, 14);
}

static int parse(int mode, const char *text, int len)
{
    int v[14];
    const int count = sq_split(text, len, v, 14);
    if (count != 8 && count != 9 && count != 14) return 0;
    if (v[0] < 1 || v[0] > 3) return 0;
    if (v[1] >= RG_STYLES || v[2] >= RG_VARS || v[3] > 100 || v[4] < 5 || v[4] > 100 || v[5] > 3 || v[6] > 1) return 0;
    rg_state *s = &st[mode];
    s->swing = (uint8_t)v[3];
    s->gate = (uint8_t)v[4];
    s->fills = (uint8_t)v[5];
    s->latch = (uint8_t)v[6];
    rg_pad_preset(s->pads, RG_MAP_STOCK);
    s->row = 0;
    if (count == 9) {
        /* Version 2 : une disposition et un écart, appliqués à la table. */
        if (v[7] >= RG_MAPS || v[8] > 11) return 0;
        rg_pad_preset(s->pads, v[7]);
        for (int row = 0; row < RG_ROWS; row += 1) {
            const int pad = s->pads[row] + v[8];
            s->pads[row] = (uint8_t)(pad > 23 ? 23 : pad);
        }
    } else if (count == 14) {
        if (v[7] >= RG_ROWS) return 0;
        s->row = (uint8_t)v[7];
        for (int row = 0; row < RG_ROWS; row += 1) {
            if (v[8 + row] > 23) return 0;
            s->pads[row] = (uint8_t)v[8 + row];
        }
    }
    return select_bar(mode, v[1], v[2]);
}

#ifndef OP1_HOST
static char sql[512];
static sq_store_t store = {.name = "rythmes", .ser = serialize, .parse = parse, .sql = sql, .cap = sizeof sql, .maxlen = 512};

static void *get_player(void)
{
    if (!store.ready) {
        for (int mode = 0; mode < RG_MODES; mode += 1) {
            st[mode].style = 0; st[mode].variation = 0; st[mode].latch = 1;
            st[mode].swing = 50; st[mode].gate = 70; st[mode].fills = 0;
            rg_pad_preset(st[mode].pads, RG_MAP_STOCK); st[mode].row = 0;
            for (int row = 0; row < RG_ROWS; row += 1) st[mode].id[row] = -1;
        }
        sq_store_load(&store);
        for (int mode = 0; mode < RG_MODES; mode += 1) ensure(mode);
    }
    return &player;
}
#endif

/* ---- encodeurs : bleu style, vert swing, blanc tenue, rouge fills. Un appui sur le bleu
 * tient la lecture (latch), un appui sur le rouge ajoute le fill du dernier temps. ---- */
static int clamp(int x, int lo, int hi) { return x < lo ? lo : x > hi ? hi : x; }

/* Changer de style, toujours de la même façon : le cran du potentiomètre, la barre repliée,
 * la lecture repart sur le nouveau style. Appelé par le vert et par les crans rapides. */
static void turn_style(int mode, rg_state *s, int delta)
{
    const int style = rg_style_step(s->style, delta);
    if (select_bar(mode, style, s->variation)) { stop(s); s->running = 1; }
}

static void dirty(void)
{
#ifndef OP1_HOST
    if (store.ready) sq_store_dirty(&store);
#endif
}

/*
 * Les quatre encodeurs, et ce que Shift y ajoute :
 *   bleu   = le pad de la ligne en cours (la convention de frappe) | Shift = ligne suivante
 *   vert   = le style                                             | Shift = disposition STOCK
 *   blanc  = le swing                                             | Shift = la tenue des notes
 *   rouge  = les fills                                            | Shift = disposition PACKED
 * Un appui sur le bleu tient la lecture ; les autres appuis remettent leur réglage d'usine.
 */
static void turn(int mode, int knob, int delta, int shift)
{
    if ((unsigned)mode >= RG_MODES || (unsigned)knob > 3) return;
    rg_state *s = &st[mode];
    ensure(mode);
    const int step = delta > 0 ? 1 : -1;
    if (shift) {
        if (knob == 0) {
            s->row = (uint8_t)((s->row + (delta > 0 ? 1 : RG_ROWS - 1)) % RG_ROWS);
        } else if (knob == 1) {
            rg_pad_preset(s->pads, RG_MAP_STOCK);
        } else if (knob == 2) {
            s->gate = (uint8_t)clamp((int)s->gate + step * 5, 5, 100);
        } else {
            rg_pad_preset(s->pads, RG_MAP_PACKED);
        }
        dirty();
        return;
    }
    if (knob == 0) {
        s->pads[s->row] = (uint8_t)clamp((int)s->pads[s->row] + step, 0, 23);
    } else if (knob == 1) {
        turn_style(mode, s, step);
    } else if (knob == 2) {
        s->swing = (uint8_t)clamp((int)s->swing + step * 5, 0, 100);
    } else {
        s->fills = (uint8_t)clamp((int)s->fills + step, 0, 3);
        select_bar(mode, s->style, s->variation);
        if (s->fills) rg_fill(&bars[mode], s->fills, 0x1234u + (uint32_t)s->style);
    }
    dirty();
}

static void press(int mode, int knob, int shift)
{
    if ((unsigned)mode >= RG_MODES || (unsigned)knob > 3) return;
    rg_state *s = &st[mode];
    ensure(mode);
    if (knob == 0 && !shift) {
        s->latch = (uint8_t)!s->latch;
        if (s->latch && !s->running) { s->running = 1; s->step = 0; s->tick = 0; }
    } else if (knob == 0 && shift) {
        turn_style(mode, s, 5);                /* le gros cran : +5 styles d'un coup */
    } else if (knob == 1) {
        rg_pad_preset(s->pads, RG_MAP_STOCK);
    } else if (knob == 2 && shift) {
        turn_style(mode, s, -5);               /* et le retour : -5 styles */
    } else if (knob == 2) {
        s->swing = 50;
        s->gate = 70;
    } else if (knob == 3) {
        s->fills = 0;
        select_bar(mode, s->style, s->variation);
    }
    dirty();
}

/* Ne rien prendre ici, exprès : ce crochet reçoit les codes du KeyHandler (0x27, 0x0D, 0x28…,
 * voir latch.c key_index) AVANT le player, et consommer une touche ici empêcherait le player
 * de la voir — donc de changer de barre. Le clavier est pris par down()/up(), plus bas. */
static int key(int mode, int code, int pressed, int shift)
{
    (void)mode; (void)code; (void)pressed; (void)shift;
    return 0;
}

static void midi_start(void)
{
    for (int mode = 0; mode < RG_MODES; mode += 1) {
        st[mode].step = 0;
        st[mode].tick = 0;
    }
}

/* ---- écran : grille des 16 pas, style, variation, réglages, deux batteurs ---- */
static void text(void *r, int x, int y, int scale_q10, const char *value, const uint8_t *color)
{
    sq_text(r, OP1_Q10(x), OP1_Q10(y - 4), scale_q10, value, 768, color);
}

static void screen_init(void *scr) { (void)scr; }

static void screen_update(void *scr, int dt)
{
    op1_screen_draw_cached(scr, dt, 0);
    void *r = op1_raster();
    const int mode = MODE();
    rg_state *s = &st[mode];
    const uint8_t white[4] = {232, 232, 232, 255}, blue[4] = {105, 142, 255, 255};
    const uint8_t green[4] = {0, 223, 160, 255}, red[4] = {255, 49, 90, 255};

    char line[32];
    char *p = sq_cat(line, rg_style_names[s->style]);
    *p++ = ' ';
    *p++ = (char)('A' + s->variation);
    *p++ = '/';
    p = sq_num(p, RG_VARS, 1);          /* A/24 : on voit la barre et le nombre de touches */
    *p = 0;
    text(r, 12, 16, OP1_Q10(1.5), line, white);

    /* Le style dans la bibliothèque : 6/62, pour savoir où l'on est quand on tourne le vert. */
    p = sq_num(line, (uint32_t)(s->style + 1), 1);
    *p++ = '/';
    p = sq_num(p, RG_STYLES, 1);
    *p = 0;
    text(r, 246, 18, OP1_Q10(0.8), line, blue);

    p = sq_cat(line, "SWING ");
    p = sq_num(p, s->swing, 1);
    p = sq_cat(p, " GATE ");
    p = sq_num(p, s->gate, 1);
    p = sq_cat(p, " FILL ");
    p = sq_num(p, s->fills, 1);
    *p = 0;
    text(r, 12, 34, OP1_Q10(0.9), line, green);

    /* La ligne qu'on regle et le pad qu'elle vise : sans ca, Shift+bleu et le bleu
     * changeraient un reglage invisible. */
    rg_pad_text(line, s->pads, s->row);
    text(r, 12, 52, OP1_Q10(0.9), line, white);

    /* Le potentiomètre des styles : une piste de 62 crans sous les réglages, l'aiguille sur le
     * style courant. Un cran tous les 4 pixels, un cran long tous les 7 (les familles), et
     * l'aiguille en rouge : on voit où l'on est dans la bibliothèque sans lire le petit 6/62. */
    {
        static const uint8_t grey[4] = {110, 110, 110, 255};
        const int x0 = 12, x1 = 188, y = 79;
        const op1_pt a = {OP1_Q10(x0), OP1_Q10(y)}, b = {OP1_Q10(x1), OP1_Q10(y)};
        op1_raster_line(r, &a, &b, OP1_Q10(1.0), grey);
        for (int style = 0; style < RG_STYLES; style += 1) {
            const int x = x0 + (style * (x1 - x0)) / (RG_STYLES - 1);
            const int h = (style % 7 == 0) ? 4 : 2;
            const op1_pt t0 = {OP1_Q10(x), OP1_Q10(y - h)}, t1 = {OP1_Q10(x), OP1_Q10(y + h)};
            op1_raster_line(r, &t0, &t1, OP1_Q10(1.0), style == s->style ? red : white);
        }
        const int nx = x0 + (s->style * (x1 - x0)) / (RG_STYLES - 1);
        const op1_pt n0 = {OP1_Q10(nx), OP1_Q10(y - 11)}, n1 = {OP1_Q10(nx), OP1_Q10(y + 11)};
        op1_raster_line(r, &n0, &n1, OP1_Q10(2.0), red);
    }

    /* Les 16 pas : largeur 14, hauteur 8, à partir de x = 12. */
    const int y = 96;
    for (int step = 0; step < RG_STEPS; step += 1) {
        const int x = 12 + step * 18;
        uint32_t mask = 0;
        for (int row = 0; row < RG_ROWS; row += 1) mask |= (bars[mode].mask[row] >> (step * 2)) & 3u;
        const int lit = (mask != 0) || (s->running && s->step == step);
        const uint8_t *color = s->running && s->step == step ? red : (mask ? white : blue);
        if (lit) {
            const op1_pt a = {OP1_Q10(x), OP1_Q10(y)}, b = {OP1_Q10(x), OP1_Q10(y + 10)};
            const op1_pt c = {OP1_Q10(x + 12), OP1_Q10(y + 10)}, d = {OP1_Q10(x + 12), OP1_Q10(y)};
            op1_raster_line(r, &a, &b, OP1_Q10(2.0), color);
            op1_raster_line(r, &b, &c, OP1_Q10(2.0), color);
            op1_raster_line(r, &c, &d, OP1_Q10(2.0), color);
            op1_raster_line(r, &d, &a, OP1_Q10(2.0), color);
        } else {
            const op1_pt a = {OP1_Q10(x), OP1_Q10(y)};
            const op1_pt b = {OP1_Q10(x), OP1_Q10(y + 2)};
            op1_raster_line(r, &a, &b, OP1_Q10(1.0), blue);
        }
    }

    /* Les deux batteurs : un trait par bras, qui bat sur le temps 1 et 3 (kick, à gauche)
     * et sur 2 et 4 (caisse claire, à droite). C'est la mesure qu'on voit, pas une décoration. */
    const int beat = s->running ? (s->step >> 2) & 3 : -1;
    const int arm_left = (beat == 0 || beat == 2) ? 10 : 0;
    const int arm_right = (beat == 1 || beat == 3) ? 10 : 0;
    {
        /* Épaules posées sur les deux figures du SVG (rythmes.svg), bras dessinés ici. */
        const op1_pt shoulder_l = {OP1_Q10(215), OP1_Q10(62)}, hand_l = {OP1_Q10(200), OP1_Q10(70 + arm_left)};
        const op1_pt shoulder_r = {OP1_Q10(275), OP1_Q10(62)}, hand_r = {OP1_Q10(290), OP1_Q10(70 + arm_right)};
        op1_raster_line(r, &shoulder_l, &hand_l, OP1_Q10(2.0), white);
        op1_raster_line(r, &shoulder_r, &hand_r, OP1_Q10(2.0), white);
    }
}

const op1_screen_t SCREEN_rythmes = {screen_init, screen_update};

#ifndef OP1_HOST
static const op1_seq_type_t type = {
    .name = "rythmes", .player = get_player, .svg = "rythmes.svg", .screen = &SCREEN_rythmes,
    .key = key, .press = press, .turn = turn, .midi_start = midi_start,
};
const op1_feature_t FEATURE_rythmes = {.api = OP1_FEATURE_API, .priority = 1000, .name = "rythmes", .seq = &type};
#else
void rythmes_host_mode(int mode) { host_mode = mode; }
int rythmes_host_tick(void) { return st[MODE()].step; }
#endif
