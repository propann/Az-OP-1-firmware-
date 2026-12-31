"""Engendre les barres du séquenceur `rythmes` : 62 styles × 24 variations.

Source de vérité musicale : ce fichier. Chaque style est décrit par ses cellules, en clair :

    kicks[4]    quatre squelettes de grosse caisse (16 pas, `x` frappe, `X` accent)
    snares[4]   la caisse claire de chaque squelette
    percs[4]    la percussion qui porte l'identité du style (tom, 808, log drum, conga…)
    chats[2]    charleston fermé léger puis dense (shaker, tambourin, cloche…)
    ohat        charleston ouvert
    clap        clap / rimshot

Les 24 variations d'un style sont les 4 squelettes × 6 couches :

    0  sec              le squelette seul
    1  charleston       + chats[0]
    2  doubles          + chats[1]
    3  ouvert           + chats[0] + ohat
    4  clap             + chats[0] + clap
    5  tom et fill      + chats[0] + clap + un fill de tom sur le dernier temps

Les accents sont posés par les règles du genre : temps 1 de la grosse caisse, contretemps de la
caisse claire et du clap (pas 4 et 12), dernier pas du fill. Le reste garde ce qui est écrit.

Sortie : `plugins/rythmes/rythmes_bars.h` (masques 2 bits par pas, 62 × 24 × 6 × 4 octets) et un
contrôle complet des invariants. Rien n'est envoyé nulle part ; l'outil n'écrit que ce fichier.

    python tools/op1rhythms.py --check      # valide et n'écrit rien
    python tools/op1rhythms.py --write      # réécrit rythmes_bars.h
    python tools/op1rhythms.py --grid HOUSE # imprime les 24 barres d'un style

GPL-3.0-or-later avec la permission firmware OP-1.
"""
import argparse
import sys
from pathlib import Path

STEPS = 16
ROWS = 6
KICK, SNARE, CHAT, OHAT, CLAP, TOM = range(ROWS)
ROW_NAMES = ('KICK', 'SNARE', 'CHAT', 'OHAT', 'CLAP', 'TOM')

# ---------------------------------------------------------------------------------------------
# Les 20 styles. BPM : tempo de référence du genre (la machine garde le sien, c'est une indication).
# ---------------------------------------------------------------------------------------------
STYLES = [
    dict(
        name='HOUSE', bpm=124, family='four-on-the-floor',
        note="grosse caisse sur chaque temps, shaker en doubles-croches, clap sur 2 et 4",
        kicks=['x...x...x...x...', 'x...x...x..xx...', 'x..xx...x...x...', 'x...x...x...x..x'],
        snares=['................', '....o.......o...', '........o.......', '....o..o....o...'],
        percs=['................', '................', '................', '................'],
        chats=['xoxoxoxoxoxoxoxo', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='TECHNO', bpm=134, family='driving',
        note="quatre temps secs, charleston en croches accentué sur les temps, clap 2 et 4",
        kicks=['x...x...x...x...', 'x...x...x...x..x', 'x..xx...x...x...', 'x...x...x.x.x...'],
        snares=['................', '....o.......o...', '........o.......', '....o..o....o...'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'XxxxXxxxXxxxXxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='HARDTECH', bpm=150, family='hard',
        note="grosse caisse martelée, doubles-croches pleines, clap en retour",
        kicks=['x...x...x...x...', 'x...x...x...x..x', 'x..xx..xx..xx..x', 'x...x.x.x...x.x.'],
        snares=['....x.......x...', '....x.......x..o', '....x.......x...', '....x...o...x...'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='MELODIC', bpm=124, family='melodic',
        note="quatre temps, charleston clairsemé, tom en fin de phrase",
        kicks=['x...x...x...x...', 'x...x...x.....x.', 'x.......x...x...', 'x...x...x...x..x'],
        snares=['................', '............o...', '........o.......', '....o.......o...'],
        percs=['................', '..............x.', '..............x.', '..............x.'],
        chats=['..x.x...x.x...x.', 'x.x.xx.xx.x.xx.x'],
        ohat='..x...x...x...x.',
        clap='........x.......',
    ),
    dict(
        name='AFROHOUS', bpm=122, family='afro house',
        note="quatre temps avec poussées syncopées, shaker en doubles-croches, conga",
        kicks=['x...x...x...x...', 'x..x..x...x..x..', 'x...x..x..x...x.', 'x..x.x...x..x.x.'],
        snares=['................', '....o.......o...', '.........o......', '....o..o....o...'],
        percs=['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.'],
        chats=['x.oxx.oxx.oxx.ox', 'xoxoxoxoxoxoxoxo'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='AMAPIANO', bpm=112, family='amapiano',
        note="log drum (tom) syncopé, grosse caisse qui respire, shaker, clap discret",
        kicks=['x...x...x...x...', 'x.....x..x......', 'x..x......x..x..', 'x.....x...x...x.'],
        snares=['................', '........o.......', '....o...........', '................'],
        percs=['x..x..x...x.x...', 'x..x..x...x.x..x', 'x..x..x..x..x...', '..x..x..x..x..x.'],
        chats=['x.oxx.oxx.oxx.ox', 'xoxoxoxoxoxoxoxo'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='AFROBEAT', bpm=108, family='afrobeats',
        note="grosse caisse 3-3-2, congas, clap en retour, shaker",
        kicks=['x..x..x...x..x..', 'x..x..x.x.x..x..', 'x...x..x..x...x.', 'x.x..x....x.x...'],
        snares=['....x.......x...', '....x..o....x...', '....x.......x...', '....x..o..o.x...'],
        percs=['..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..'],
        chats=['x.oxx.oxx.oxx.ox', 'x.x.x.x.x.x.x.x.'],
        ohat='......x...x.....',
        clap='....x.......x...',
    ),
    dict(
        name='DRILL', bpm=142, family='uk drill',
        note="808 (tom) en glissade, caisse claire sur le 3, charleston clairsemé",
        kicks=['x.......x.x.....', 'x.....x...x.....', 'x..x....x..x....', 'x.......x...x...'],
        snares=['........x.......', '........x.......', '........x....o..', '........x.......'],
        percs=['x..x......x..x..', 'x..x......x..x.x', 'x.....x...x.....', 'x..x......x..x..'],
        chats=['..x...x...x...x.', 'x.x.x.x.x.x.x.x.'],
        ohat='..............x.',
        clap='........x.......',
    ),
    dict(
        name='TRAP', bpm=140, family='trap',
        note="808 (tom), caisse claire sur le 3, charleston en doubles-croches",
        kicks=['x.......x.x.....', 'x.....x...x.....', 'x..x....x..x....', 'x.......x...x...'],
        snares=['........x.......', '........x.......', '........x.......', '........x....o..'],
        percs=['x........x......', 'x........x......', 'x........x......', 'x........x.....x'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..............x.',
        clap='........x.......',
    ),
    dict(
        name='PHONK', bpm=130, family='phonk',
        note="cowbell (charleston) en croches syncopées, caisse claire sur le 3, 808",
        kicks=['x.....x...x.....', 'x...x.....x.....', 'x.......x...x...', 'x..x..x.....x...'],
        snares=['........x.......', '........x.......', '........x...x...', '........x.......'],
        percs=['....x.......x...', '....x.......x...', '....x.......x...', '....x.......x...'],
        chats=['x.xx..x.x.xx..x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='........x.......',
    ),
    dict(
        name='JERSEY', bpm=140, family='jersey club',
        note="grosse caisse syncopée, bed squeak (charleston) en croches, clap 2 et 4",
        kicks=['x...x...x...x...', 'x..x..x...x..x..', 'x...x..x..x...x.', 'x..x.x..x..x.x..'],
        snares=['....x.......x...', '....x.......x...', '....x...o...x...', '....x.......x..o'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='BAILE', bpm=130, family='baile funk',
        note="tamborzão : grosse caisse syncopée, agogô (charleston) en doubles-croches",
        kicks=['x..x..x...x..x..', 'x..x..x.x.x..x..', 'x.x..x..x.x..x..', 'x..x..x...x...x.'],
        snares=['................', '....o.......o...', '................', '....o..o....o...'],
        percs=['..x.x.....x.x...', '..x.x.....x.x...', '..x.x.....x.x...', '..x.x.....x.x...'],
        chats=['x.xx.x.xx.xx.x.x', 'xx.xxx.xxx.xxx.x'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='DEMBOW', bpm=96, family='reggaeton',
        note="dembow : grosse caisse sur 1 et 3, caisse claire 3-6-11-14, clap en retour",
        kicks=['x.......x.......', 'x.......x....x..', 'x.....x.x.......', 'x.......x.....x.'],
        snares=['...x..x....x..x.', '...x..x....x..x.', '...xx.x....xx.x.', '...x..x..x.x..x.'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='DANCEHAL', bpm=100, family='dancehall',
        note="riddim : grosse caisse 1 et 3, cross-stick 2 et 4, percussions",
        kicks=['x.......x.......', 'x.....x.x.......', 'x.......x....x..', 'x..x....x.......'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='DNB', bpm=174, family='drum and bass',
        note="two-step : grosse caisse 1 et 3&, caisse claire 2 et 4, charleston en croches",
        kicks=['x.........x.....', 'x.........x...x.', 'x.......x.x.....', 'x.........x.xx..'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x.o.'],
        percs=['..............x.', '..............x.', '..............x.', '..............x.'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..............x.',
        clap='....x.......x...',
    ),
    dict(
        name='JUNGLE', bpm=160, family='jungle',
        note="break choppé : grosse caisse déplacée, caisse claire 2 et 4 avec fantômes, tom",
        kicks=['x.........x.....', 'x.....x...x.....', 'x.........x..x..', 'x..x......x.....'],
        snares=['....x.......x...', '....x..o....x...', '....x.......x.o.', '....x..o..o.x...'],
        percs=['..x...o...x...o.', '..x...o...x...o.', '..x...o...x...o.', '..x...o...x...o.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.xxx.xxx.xx'],
        ohat='...........x....',
        clap='....x.......x...',
    ),
    dict(
        name='UKGAR', bpm=132, family='uk garage',
        note="2-step : grosse caisse 1 et 3&, caisse claire 2 et 4, charleston shuffle (swing)",
        kicks=['x.........x.....', 'x.........x...x.', 'x.......x.x.....', 'x.........x....x'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['..............x.', '..............x.', '..............x.', '..............x.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='BREAK', bpm=136, family='breakbeat',
        note="breakbeat funk : grosse caisse déplacée, caisse claire 2 et 4 et fantômes, tom",
        kicks=['x..x..x...x..x..', 'x.....x..x...x..', 'x..x......x.x...', 'x.......x..x....'],
        snares=['....x.......x...', '....x..o....x...', '....x.....x.....', '....x.o.....x...'],
        percs=['..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.xxx.xxx.xx'],
        ohat='.....x......x...',
        clap='....x.......x...',
    ),
    dict(
        name='BOOMBAP', bpm=90, family='boom bap',
        note="boom bap : grosse caisse derrière le temps, caisse claire 2 et 4, charleston shuffle",
        kicks=['x......x..x.....', 'x.....x...x.....', 'x..x......x..x..', 'x......x.....x..'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x.o.'],
        percs=['..............x.', '..............x.', '..............x.', '..............x.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='DISCO', bpm=120, family='disco',
        note="disco : quatre temps, charleston ouvert sur les contretemps, clap 2 et 4, tom",
        kicks=['x...x...x...x...', 'x...x...x..xx...', 'x..xx...x...x...', 'x...x...x...x..x'],
        snares=['................', '........o.......', '....o.......o...', '................'],
        percs=['..............x.', '..............x.', '..............x.', '..............x.'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    # -------------------------------------------------------------------------------------
    # Deuxième vague : les maisons et les clubs (Chicago, Detroit, UK, Baltimore, Philly,
    # Jersey, footwork) et les breaks documentés.
    # -------------------------------------------------------------------------------------
    dict(
        name='CHIHOUSE', bpm=122, family='chicago house',
        note="quatre temps, shaker en doubles-croches, clap 2 et 4",
        kicks=['x...x...x...x...', 'x...x...x..xx...', 'x..xx...x...x...', 'x...x...x...x..x'],
        snares=['................', '....o.......o...', '........o.......', '....o..o....o...'],
        percs=['................', '................', '................', '................'],
        chats=['x.oxx.oxx.oxx.ox', 'xoxoxoxoxoxoxoxo'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='DEEP', bpm=118, family='deep house',
        note="quatre temps feutrés, charleston en croches, shaker fantôme, clap 2 et 4",
        kicks=['x...x...x...x...', 'x...x...x.....x.', 'x..x....x...x...', 'x...x...x..xx...'],
        snares=['................', '....o.......o...', '........o.......', '....o.......o..o'],
        percs=['..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='TECHH', bpm=126, family='tech house',
        note="quatre temps punchy, charleston ouvert sur les contretemps, tom en réponse",
        kicks=['x...x...x...x...', 'x...x...x..x.x..', 'x..xx...x...x...', 'x...x...x...x..x'],
        snares=['................', '....o.......o...', '................', '....o..o....o...'],
        percs=['......x.......x.', '......x.......x.', '......x.......x.', '......x.......x.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='MINIMAL', bpm=128, family='minimal',
        note="presque rien : quatre temps, un charleston sur les contretemps, un rim",
        kicks=['x...x...x...x...', 'x.......x...x...', 'x...x.......x...', 'x...x...x.....x.'],
        snares=['................', '........o.......', '....o...........', '................'],
        percs=['..............x.', '..............x.', '..............x.', '..............x.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='........x.......',
    ),
    dict(
        name='ACID', bpm=130, family='acid house',
        note="quatre temps, charleston en doubles-croches, clap 2 et 4",
        kicks=['x...x...x...x...', 'x...x...x..xx...', 'x..xx...x...x...', 'x...x..xx...x...'],
        snares=['................', '....o.......o...', '................', '....o.......o...'],
        percs=['................', '................', '................', '................'],
        chats=['xoxoxoxoxoxoxoxo', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='DETROIT', bpm=130, family='detroit techno',
        note="quatre temps, shaker, conga en réponse, clap 2 et 4",
        kicks=['x...x...x...x...', 'x...x...x...x..x', 'x..x....x...x...', 'x...x..x..x...x.'],
        snares=['................', '....o.......o...', '........o.......', '....o.......o...'],
        percs=['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.'],
        chats=['x.oxx.oxx.oxx.ox', 'x.x.x.x.x.x.x.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='PHILLY', bpm=130, family='philly club',
        note="kick 1 et 3&, tambourin en doubles-croches, clap 2 et 4",
        kicks=['x...x...x.x.....', 'x...x...x.x...x.', 'x..x..x.x.x.....', 'x...x..xx.x...x.'],
        snares=['................', '....o.......o...', '................', '....o.......o...'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='BALTIMOR', bpm=130, family='baltimore club',
        note="kick 1, 2& et 3&, tambourin serré, clap 2 et 4",
        kicks=['x...x..x.x..x...', 'x...x..x.x..x..x', 'x..x....x.x.....', 'x...x.x.x..x....'],
        snares=['................', '....o...........', '................', '........o.......'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='GHETTO', bpm=145, family='ghetto tech',
        note="kick syncopé rapide, caisse claire en retour, charleston en doubles",
        kicks=['x...x...x...x...', 'x..x..x..x..x...', 'x...x..x..x..x..', 'x.x...x.x...x.x.'],
        snares=['....x.......x...', '....x.......x...', '....x.......x...', '....x.......x...'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='FOOTWORK', bpm=160, family='footwork',
        note="kick rare, caisse claire sur le 3, charleston en rafale, tom fantôme",
        kicks=['x.........x.....', 'x.......x.x.....', 'x.........x..x..', 'x..x......x.....'],
        snares=['........x.......', '........x.......', '........x.......', '........x.....x.'],
        percs=['..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..............x.',
        clap='........x.......',
    ),
    dict(
        name='UKFUNK', bpm=130, family='uk funky',
        note="kick syncopé, caisse claire 2 et 4, conga, charleston en croches",
        kicks=['x...x...x...x...', 'x...x..x..x.....', 'x..x....x...x...', 'x...x...x..x....'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x...'],
        percs=['..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='MOOMBAH', bpm=108, family='moombahton',
        note="dembow lent : kick 1 et 3, caisse claire 3-6-11-14, charleston en croches",
        kicks=['x.......x.......', 'x.....x.x.......', 'x.......x....x..', 'x...x...x.......'],
        snares=['...x..x....x..x.', '...x..x....x..x.', '...xx.x....xx.x.', '...x..x..x.x..x.'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='GUARACHA', bpm=130, family='guaracha',
        note="quatre temps, caisse claire dembow, guacharaca (charleston) syncopée",
        kicks=['x...x...x...x...', 'x...x..xx...x...', 'x..xx...x...x...', 'x...x...x...x..x'],
        snares=['...x..x....x..x.', '...x..x....x..x.', '...x.x.....x..x.', '...x..x..x.x..x.'],
        percs=['................', '................', '................', '................'],
        chats=['x.xx.x.xx.xx.x.x', 'xx.xxx.xxx.xxx.x'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='AFRODRILL', bpm=110, family='afro drill',
        note="caisse claire drill sur le 3, conga afro, kick syncopé, shaker",
        kicks=['x.......x.x.....', 'x.....x...x.....', 'x..x....x..x....', 'x.......x...x...'],
        snares=['........x.......', '........x.......', '........x....o..', '........x.......'],
        percs=['..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..'],
        chats=['x.oxx.oxx.oxx.ox', 'x.x.x.x.x.x.x.x.'],
        ohat='......x...x.....',
        clap='....x.......x...',
    ),
    dict(
        name='NYDRILL', bpm=145, family='ny drill',
        note="808 (tom) en glissade, caisse claire sur le 3, charleston clairsemé",
        kicks=['x.......x.x.....', 'x.....x...x.....', 'x..x....x..x....', 'x.......x...x...'],
        snares=['........x.......', '........x.......', '........x....o..', '........x.......'],
        percs=['x..x......x..x..', 'x..x......x..x..', 'x..x......x..x..', 'x..x......x..x..'],
        chats=['..x...x...x...x.', 'x.x.x.x.x.x.x.x.'],
        ohat='..............x.',
        clap='........x.......',
    ),
    dict(
        name='HYPERPOP', bpm=160, family='hyperpop',
        note="kick quatre temps, charleston en doubles serré, clap 2 et 4",
        kicks=['x...x...x...x...', 'x..x..x...x..x..', 'x...x..x..x...x.', 'x.x..x..x..x.x..'],
        snares=['....x.......x...', '....x.......x...', '....x...o...x...', '....x.......x..o'],
        percs=['................', '................', '................', '................'],
        chats=['xxxxxxxxxxxxxxxx', 'x.xxx.xxx.xxx.xx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='LOFI', bpm=85, family='lo-fi hip hop',
        note="boom bap feutré : kick derrière le temps, caisse claire 2 et 4, charleston shuffle",
        kicks=['x......x..x.....', 'x.....x...x.....', 'x..x......x..x..', 'x......x.....x..'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x.o.'],
        percs=['..............x.', '..............x.', '..............x.', '..............x.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='TRIPHOP', bpm=90, family='trip hop',
        note="half-time : caisse claire sur le 3, charleston en croches, tom fantôme",
        kicks=['x.........x.....', 'x.....x...x.....', 'x.........x..x..', 'x..x......x.....'],
        snares=['........x.......', '........x.......', '........x....o..', '........x...o...'],
        percs=['..o.......o.....', '..o.......o.....', '..o.......o.....', '..o.......o.....'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='...........x....',
        clap='........x.......',
    ),
    dict(
        name='BIGBEAT', bpm=128, family='big beat',
        note="breakbeat lourd : kick appuyé, caisse claire 2 et 4, tom en levée",
        kicks=['x..x..x...x..x..', 'x.....x..x...x..', 'x..x......x.x...', 'x.......x..x....'],
        snares=['....x.......x...', '....x..o....x...', '....x.....x.....', '....x.o.....x...'],
        percs=['..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.xxx.xxx.xx'],
        ohat='.....x......x...',
        clap='....x.......x...',
    ),
    dict(
        name='ELECTRO', bpm=128, family='electro',
        note="kick 808 syncopé, clap 2 et 4, charleston en doubles",
        kicks=['x...x...x...x...', 'x..x..x...x..x..', 'x.....x...x.....', 'x...x..x..x...x.'],
        snares=['....x.......x...', '....x.......x...', '....x.......x..o', '....x...o...x...'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='AMEN', bpm=170, family='breakbeat classique',
        note="grille publiée du Amen break : kick 1, 3, 3& et 4, caisse claire 2 et 4, fantômes",
        kicks=['x.x.......xx....', 'x.x.......x.x...', 'x.x.....x.xx....', 'x.x.......xx..x.'],
        snares=['....X..o.o.....o', '....X..o.o.....o', '....X..o.o.....o', '....X..o.o.....o'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..............x.',
        clap='....o.......o...',
    ),
    dict(
        name='FUNKYDR', bpm=105, family='breakbeat classique',
        note="grille publiée de Funky Drummer : kick 1, 3 et 3&, caisse claire 2 et 4, fantômes, hat ouvert",
        kicks=['x.x.......x.....', 'x.x.....x.x.....', 'x.x.......x...x.', 'x.x..x....x.....'],
        snares=['....X..o.o.....o', '....X..o.o.....o', '....X..o.o.....o', '....X..o.o.....o'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='.....x......x...',
        clap='....o.......o...',
    ),
    # -------------------------------------------------------------------------------------
    # Troisième vague : le carnet de commandes de docs/PARTITIONS-SOURCES.md, moitié musique
    # du monde (go-go, funk 44, soul, cumbia, salsa, merengue, samba, bossa, soca, kuduro,
    # zouk, coupé-décalé) et moitié clubs (hardtek, schranz, trance, riddim, trap EDM, latin
    # trap, afroswing, IDM). Même modèle : 4 squelettes × 6 couches.
    # -------------------------------------------------------------------------------------
    dict(
        name='GO-GO', bpm=100, family='go-go',
        note="go-go de Washington : kick 1 et 3, caisse claire 2 et 4 très fantômée, congas",
        kicks=['x.......x.......', 'x.....x.x.......', 'x.......x....x..', 'x...x...x.......'],
        snares=['....x.......x...', '....x..o....x...', '....x.......x..o', '....x.o..o..x...'],
        percs=['..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='FUNK44', bpm=105, family='funk',
        note="funk 4/4 : kick 1, 2& et 3&, caisse claire 2 et 4, charleston en doubles",
        kicks=['x..x..x...x..x..', 'x.....x..x...x..', 'x..x......x.x...', 'x.......x..x....'],
        snares=['....x.......x...', '....x..o....x...', '....x.....x.....', '....x.o.....x...'],
        percs=['..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.', '..o...o...o...o.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.xxx.xxx.xx'],
        ohat='.....x......x...',
        clap='....x.......x...',
    ),
    dict(
        name='SOUL', bpm=95, family='soul 60s',
        note="soul : kick 1 et 3, caisse claire 2 et 4 avec fantômes, tambourin, tom en levée",
        kicks=['x.......x.......', 'x.....x.x.......', 'x.......x....x..', 'x..x....x.......'],
        snares=['....x.......x...', '....x..o....x...', '....x.......x..o', '....x.o.....x...'],
        percs=['..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='...........x....',
        clap='....x.......x...',
    ),
    dict(
        name='CUMBIA', bpm=95, family='cumbia',
        note="cumbia : kick 1 et 3, guacharaca (charleston) syncopée, conga, rim",
        kicks=['x.......x.......', 'x.......x....x..', 'x.....x.x.......', 'x...x...x.......'],
        snares=['................', '....o.......o...', '........o.......', '................'],
        percs=['..x.x...x.x.....', '..x.x...x.x.....', '..x.x...x.x.....', '..x.x...x.x.....'],
        chats=['x.xx.x.xx.xx.x.x', 'xx.xxx.xxx.xxx.x'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='SALSA', bpm=180, family='salsa',
        note="salsa : clave 3-2 (charleston), tumbao (conga), kick 1 et 3",
        kicks=['x.......x.......', 'x.......x.....x.', 'x.....x.x.......', 'x.......x....x..'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['..x..x..x..x..x.', '..x..x..x..x..x.', '..x..x..x..x..x.', '..x..x..x..x..x.'],
        chats=['x..x..x...x..x..', 'x..x..x.x.x..x..'],
        ohat='..............x.',
        clap='....x.......x...',
    ),
    dict(
        name='MERENGUE', bpm=140, family='merengue',
        note="merengue : kick 1 et 3, tambora (conga) en croches, guiro (charleston) en doubles",
        kicks=['x.......x.......', 'x..x....x.......', 'x.......x....x..', 'x.......x...x...'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..............x.',
        clap='....x.......x...',
    ),
    dict(
        name='SAMBA', bpm=100, family='samba',
        note="samba : surdo (kick) 1 et 3, tamborim (charleston) syncopé, agogô",
        kicks=['x.......x.......', 'x.....x.x.......', 'x.......x....x..', 'x..x....x.......'],
        snares=['................', '....o.......o...', '........o.......', '................'],
        percs=['..x.x...x.x...x.', '..x.x...x.x...x.', '..x.x...x.x...x.', '..x.x...x.x...x.'],
        chats=['x.xx.xx.x.xx.xx.', 'x.xxx.xxx.xxx.xx'],
        ohat='..............x.',
        clap='....x.......x...',
    ),
    dict(
        name='BOSSA', bpm=130, family='bossa nova',
        note="bossa : kick 1 et 3, rim (clap), shaker en doubles, charleston feutré",
        kicks=['x.......x.......', 'x.......x....x..', 'x.....x.x.......', 'x.......x...x...'],
        snares=['................', '....o.......o...', '........o.......', '................'],
        percs=['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.'],
        chats=['xoxoxoxoxoxoxoxo', 'x.xxx.x.x.xxx.x.'],
        ohat='..............x.',
        clap='....x.......x...',
    ),
    dict(
        name='SOCA', bpm=130, family='soca',
        note="soca : kick 1 et 3, cowbell (charleston) en croches, caisse claire 2 et 4",
        kicks=['x...x...x...x...', 'x..x..x.x..x..x.', 'x.......x....x..', 'x...x..x..x.....'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='KUDURO', bpm=130, family='kuduro',
        note="kuduro : kick 1, 2& et 3&, caisse claire 2 et 4, conga syncopée",
        kicks=['x...x..x.x..x...', 'x..x..x...x..x..', 'x...x...x..x.x..', 'x.x..x..x.x.....'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['..x.x...x.x...x.', '..x.x...x.x...x.', '..x.x...x.x...x.', '..x.x...x.x...x.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='ZOUK', bpm=120, family='zouk',
        note="zouk : kick 1 et 3&, caisse claire 2 et 4, conga, charleston en croches",
        kicks=['x.......x.......', 'x.....x.x.......', 'x.......x..x....', 'x...x...x.......'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..', '..x..x....x..x..'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='COUPE', bpm=125, family='coupé-décalé',
        note="coupé-décalé : kick syncopé, caisse claire 2 et 4, percussions, charleston",
        kicks=['x..x..x...x..x..', 'x.....x..x...x..', 'x..x..x....x.x..', 'x...x..x.x......'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['..x.x.....x.x...', '..x.x.....x.x...', '..x.x.....x.x...', '..x.x.....x.x...'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='HARDTEKK', bpm=165, family='hardtek',
        note="hardtek : grosse caisse martelée, caisse claire 2 et 4, charleston en doubles",
        kicks=['x...x...x...x...', 'x..xx..xx..xx..x', 'x...x..xx...x..x', 'x..x.x..x..x.x..'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['................', '................', '................', '................'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='SCHRANZ', bpm=150, family='schranz',
        note="schranz : quatre temps, charleston ouvert, clap 2 et 4, tom",
        kicks=['x...x...x...x...', 'x...x...x..xx...', 'x..xx...x...x...', 'x...x...x...x..x'],
        snares=['................', '....o.......o...', '........o.......', '....o..o....o...'],
        percs=['..............x.', '..............x.', '..............x.', '..............x.'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='TRANCE', bpm=138, family='trance',
        note="trance : quatre temps, basse offbeat (tom), charleston en doubles, clap 2 et 4",
        kicks=['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...'],
        snares=['................', '....o.......o...', '........o.......', '....o..o....o...'],
        percs=['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='RIDDIM', bpm=140, family='dubstep / riddim',
        note="riddim : kick 1 et 3&, caisse claire sur le 3, sub (tom), charleston clairsemé",
        kicks=['x.........x.....', 'x.......x.x.....', 'x.........x..x..', 'x.....x...x.....'],
        snares=['........x.......', '........x.......', '........x....o..', '........x.......'],
        percs=['x..........x....', 'x..........x....', 'x..........x....', 'x..........x....'],
        chats=['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'],
        ohat='..............x.',
        clap='........x.......',
    ),
    dict(
        name='TRAPEDM', bpm=150, family='trap EDM',
        note="trap EDM : kick quatre temps, caisse claire sur le 3, charleston en rafale",
        kicks=['x...x...x...x...', 'x..x..x...x..x..', 'x...x..x..x...x.', 'x.x..x..x..x.x..'],
        snares=['........x.......', '........x.......', '........x....o..', '........x.......'],
        percs=['................', '................', '................', '................'],
        chats=['xxxxxxxxxxxxxxxx', 'x.xxx.xxx.xxx.xx'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='LATINTRAP', bpm=130, family='latin trap',
        note="latin trap : kick 1 et 3, caisse claire dembow, 808 (tom), charleston",
        kicks=['x.......x.......', 'x.....x.x.......', 'x.......x....x..', 'x...x...x.......'],
        snares=['...x..x....x..x.', '...x..x....x..x.', '...xx.x....xx.x.', '...x..x..x.x..x.'],
        percs=['x..x......x..x..', 'x..x......x..x..', 'x..x......x..x..', 'x..x......x..x..'],
        chats=['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='AFROSWING', bpm=105, family='afroswing',
        note="afroswing : kick syncopé, caisse claire 2 et 4, shaker, conga",
        kicks=['x.....x.x.......', 'x...x..x..x.....', 'x.....x...x...x.', 'x..x....x.x.....'],
        snares=['....x.......x...', '....x.......x...', '....x..o....x...', '....x.......x..o'],
        percs=['..x.x...x.x...x.', '..x.x...x.x...x.', '..x.x...x.x...x.', '..x.x...x.x...x.'],
        chats=['x.oxx.oxx.oxx.ox', 'x.x.x.x.x.x.x.x.'],
        ohat='..x...x...x...x.',
        clap='....x.......x...',
    ),
    dict(
        name='IDM', bpm=120, family='idm / glitch',
        note="IDM : kick décalé, caisse claire hors temps, charleston en motif irrégulier",
        kicks=['x.....x...x.....', 'x..x......x..x..', 'x.......x.x...x.', 'x....x..x.......'],
        snares=['....x..o..x..o..', '....x..o..x..o..', '....x..o..x..o..', '....x..o..x..o..'],
        percs=['..o..x..o..x..o.', '..o..x..o..x..o.', '..o..x..o..x..o.', '..o..x..o..x..o.'],
        chats=['x.xxx.xx.x.xx.x.', 'xx.x.xxx.x.xx.xx'],
        ohat='..............x.',
        clap='....x.......x...',
    ),
]

LAYERS = ('sec', 'charleston', 'doubles', 'ouvert', 'clap', 'tom et fill')

VARIATIONS = len(STYLES) and 24          # 4 squelettes × 6 couches, une par touche du clavier
SKELETONS = 4
FILL_STEPS = (12, 13, 14, 15)

PRIORITY = {'.': 0, 'o': 1, 'x': 2, 'X': 3}
GLYPH = ('.', 'o', 'x', 'X')


def empty():
    return ['.'] * STEPS


def merge(*rows):
    """Union de plusieurs lignes : la frappe la plus forte l'emporte pas à pas."""
    out = empty()
    for row in rows:
        if row is None:
            continue
        if len(row) != STEPS:
            raise ValueError(f'ligne de {len(row)} pas au lieu de {STEPS} : {row!r}')
        for step, char in enumerate(row):
            if char not in PRIORITY:
                raise ValueError(f'caractère inconnu {char!r} dans {row!r}')
            if PRIORITY[char] > PRIORITY[out[step]]:
                out[step] = char
    return ''.join(out)


def accent_kick(row):
    out = list(row)
    if out[0] == 'x':
        out[0] = 'X'
    return ''.join(out)


def accent_backbeat(row):
    """Caisse claire et clap : les temps 2 et 4 portent l'accent."""
    out = list(row)
    for step in (4, 12):
        if out[step] == 'x':
            out[step] = 'X'
    return ''.join(out)


def accent_fill(row):
    out = list(row)
    if out[15] == 'x':
        out[15] = 'X'
    return ''.join(out)


def bar(style, variation):
    """Les six lignes d'une variation, dans l'ordre des pistes."""
    if not 0 <= variation < VARIATIONS:
        raise ValueError(f'variation {variation} hors 0..{VARIATIONS - 1}')
    skeleton, layer = divmod(variation, len(LAYERS))
    if skeleton >= SKELETONS:
        raise ValueError(f'squelette {skeleton} hors 0..{SKELETONS - 1}')

    row = [empty() for _ in range(ROWS)]
    row[KICK] = accent_kick(style['kicks'][skeleton])
    row[SNARE] = accent_backbeat(style['snares'][skeleton])
    row[TOM] = merge(row[TOM], style['percs'][skeleton])

    if layer >= 1:
        row[CHAT] = merge(row[CHAT], style['chats'][0])
    if layer == 2:
        row[CHAT] = merge(style['chats'][1])
    if layer == 3:
        row[OHAT] = merge(row[OHAT], style['ohat'])
    if layer >= 4:
        row[CLAP] = accent_backbeat(style['clap'])
    if layer == 5:
        fill = empty()
        for step in FILL_STEPS:
            fill[step] = 'x'
        row[TOM] = accent_fill(merge(row[TOM], ''.join(fill)))

    return [''.join(r) for r in row]


def mask_of(row):
    value = 0
    for step, char in enumerate(row):
        value |= PRIORITY[char] << (step * 2)
    return value


def bars_of(style):
    return [bar(style, v) for v in range(VARIATIONS)]


def problems():
    """Tout ce qui rendrait la grille fausse : ce que le test et le build doivent refuser."""
    issues = []
    if len(STYLES) != 62:
        issues.append(f'{len(STYLES)} styles au lieu de 20')
    names = [s['name'] for s in STYLES]
    if len(set(names)) != len(names):
        issues.append('deux styles portent le même nom')
    for s in STYLES:
        name = s['name']
        if not 1 <= len(name) <= 10:
            issues.append(f'{name} : nom de {len(name)} caractères (1 à 10)')
        if not 80 <= s['bpm'] <= 200:
            issues.append(f'{name} : {s["bpm"]} BPM hors 80..200')
        for key in ('kicks', 'snares', 'percs'):
            if len(s[key]) != SKELETONS:
                issues.append(f'{name} : {len(s[key])} {key} au lieu de {SKELETONS}')
            for row in s[key]:
                if len(row) != STEPS or any(c not in PRIORITY for c in row):
                    issues.append(f'{name} : {key} invalide {row!r}')
        for key in ('chats', 'ohat', 'clap'):
            rows = s[key] if isinstance(s[key], list) else [s[key]]
            for row in rows:
                if len(row) != STEPS or any(c not in PRIORITY for c in row):
                    issues.append(f'{name} : {key} invalide {row!r}')
        if not any(c in 'xX' for c in s['chats'][0]):
            issues.append(f'{name} : charleston léger vide')
        if s['chats'][0] == s['ohat']:
            issues.append(f'{name} : charleston ouvert identique au léger (deux variations pareilles)')
        if not any(c in 'xXo' for c in s['clap']):
            issues.append(f'{name} : clap vide (la couche clap serait la couche charleston)')
        for skeleton in range(SKELETONS):
            if s['kicks'][skeleton][0] not in 'xX':
                issues.append(f'{name} squelette {skeleton} : pas de grosse caisse sur le temps 1')
        seen = set()
        for variation in range(VARIATIONS):
            rows = bar(s, variation)
            for row in rows:
                if len(row) != STEPS:
                    issues.append(f'{name}/{variation} : ligne de {len(row)} pas')
            if not any(c in 'xX' for c in rows[KICK]):
                issues.append(f'{name}/{variation} : pas une frappe de grosse caisse')
            if not any(c in 'xX' for c in ''.join(rows)):
                issues.append(f'{name}/{variation} : barre vide')
            key = tuple(rows)
            if key in seen:
                issues.append(f'{name}/{variation} : identique à une autre variation')
            seen.add(key)
    return issues


def header_text():
    lines = [
        '/* rythmes — les %s barres : %d styles × %d variations, un masque de 2 bits par pas.'
        % (fmt(len(STYLES) * VARIATIONS), len(STYLES), VARIATIONS),
        ' *',
        ' * FICHIER ENGENDRÉ par tools/op1rhythms.py — ne pas modifier à la main : la source de',
        ' * vérité est la description des styles dans cet outil, et `python tools/op1rhythms.py',
        ' * --check` (lancé par `make test-plugin`) refuse toute divergence.',
        ' *',
        ' * Un mot par pas : 0 silence, 1 fantôme, 2 frappe, 3 accent (bits 0-1 = pas 0, bits 30-31',
        ' * = pas 15). Ordre des pistes : kick, snare, chat, ohat, clap, tom.',
        ' *',
        ' * Copyright (C) 2026 Azoth (projet OP-1). GPL-3.0-or-later avec la permission firmware OP-1.',
        ' */',
        '#ifndef RYTHMES_BARS_H',
        '#define RYTHMES_BARS_H',
        '',
        '#include <stdint.h>',
        '',
        '#include "rythmes_grid.h"',
        '',
        'static const uint32_t rg_bars[RG_STYLES][RG_VARS][RG_ROWS] = {',
    ]
    for style in STYLES:
        lines.append(f'    /* {style["name"]} {style["bpm"]} — {style["note"]} */')
        lines.append('    {')
        for variation, rows in enumerate(bars_of(style)):
            masks = ', '.join(f'0x{mask_of(row):08X}u' for row in rows)
            layer = LAYERS[variation % len(LAYERS)]
            lines.append(f'        {{ {masks} }},   /* {chr(ord("A") + variation)} {layer} */')
        lines.append('    },')
    lines += [
        '};',
        '',
        '#endif',
        '',
    ]
    return '\n'.join(lines)


def grid_text(name=None):
    out = []
    for style in STYLES:
        if name and style['name'] != name:
            continue
        out.append(f"\n=== {style['name']} {style['bpm']} BPM — {style['family']} ===")
        out.append(f"    {style['note']}")
        for variation, rows in enumerate(bars_of(style)):
            out.append(f"\n{style['name']} {chr(ord('A') + variation)}  ({LAYERS[variation % len(LAYERS)]})")
            for label, row in zip(ROW_NAMES, rows):
                out.append(f'  {label:<5} |{row}|')
    return '\n'.join(out).lstrip('\n') + '\n'


def fmt(n):
    """Nombre lisible : 1008 -> « 1 008 »."""
    return f"{n:,}".replace(",", " ")


def doc_text(dump):
    """La page des grilles : table des 20 styles, puis la sortie du binaire C (ce qui sonne)."""
    head = [
        f"# rythmes — les {fmt(len(STYLES) * VARIATIONS)} barres, telles qu'elles sonnent",
        "",
        "Page engendrée : la table vient de `tools/op1rhythms.py` (la description des styles), le bloc de",
        "grilles est la sortie du binaire de test (`./rythmes_grid_test.exe --grid`), pas une illustration.",
        "`x` frappe, `X` frappe accentuée, `o` note fantôme, `.` silence ; 16 colonnes = 16 doubles-croches.",
        "",
        f"**{len(STYLES)} styles × {VARIATIONS} variations = {fmt(len(STYLES) * VARIATIONS)} séquences déjà remplies.** Une variation par touche du clavier",
        "(24 touches) : c'est le geste du plugin. Dans un style, les 24 barres sont les 4 squelettes ×",
        "6 couches — sec, charleston, doubles, ouvert, clap, tom et fill — donc chaque touche change la",
        "couleur sans quitter le genre. Le tempo de référence est une indication : la machine garde le sien.",
        "",
        "| # | Style | BPM | Famille | Ce qui fait le genre |",
        "|---|---|---|---|---|",
    ]
    for index, style in enumerate(STYLES, start=1):
        head.append(f"| {index} | **{style['name']}** | {style['bpm']} | {style['family']} | {style['note']} |")
    head += [
        "",
        "Les six pistes visent les 24 pads de la batterie ; la disposition (STOCK ou PACKED) et le pad de",
        "chaque ligne se règlent sur la machine (appui vert / rouge, Shift + bleu puis bleu), voir",
        "`docs/CONVENTION-SONS-OP1.md` pour les valeurs par kit.",
        "",
        "```text",
    ]
    nl = chr(10)
    return nl.join(head) + nl + dump.rstrip(nl) + nl + "```" + nl


def cards_text():
    """Le catalogue : une carte par style, ses quatre squelettes et ses couleurs."""
    nl = chr(10)
    head = [
        f"# rythmes — le catalogue : {len(STYLES)} styles, {fmt(len(STYLES) * VARIATIONS)} rythmes prêts à jouer",
        "",
        "Page engendrée par `tools/op1rhythms.py --cards` depuis la description des styles : c'est la",
        "musique du plugin, pas une illustration. Chaque style tient en **quatre squelettes** (la",
        "grosse caisse et la caisse claire du genre, plus sa percussion identitaire) et **six couches**",
        "qui en changent la couleur : sec, charleston, doubles, ouvert, clap, tom et fill.",
        "",
        "Sur la machine : encodeur vert pour le style, puis **une touche du clavier par barre** —",
        "A-F = squelette 1 et ses six couleurs, G-L = squelette 2, M-R = le 3, S-X = le 4.",
        "",
        "`x` frappe, `X` frappe accentuée, `o` note fantôme, `.` silence ; 16 colonnes = 16 doubles-croches.",
        "",
        "Les six couleurs, dans l'ordre des touches :",
        "",
        "| Touche | Couche | Ce qu'elle ajoute |",
        "|---|---|---|",
        "| 1re | sec | rien : le squelette nu |",
        "| 2e | charleston | le charleston fermé léger du style |",
        "| 3e | doubles | le charleston dense |",
        "| 4e | ouvert | charleston léger + charleston ouvert |",
        "| 5e | clap | charleston léger + clap sur les contretemps |",
        "| 6e | tom et fill | charleston léger + clap + un fill de tom sur le dernier temps |",
        "",
    ]
    body = []
    for index, style in enumerate(STYLES, start=1):
        body.append(f"## {index}. {style['name']} — {style['bpm']} BPM — {style['family']}")
        body.append("")
        body.append(style['note'])
        body.append("")
        body.append("| Squelette | Touches | Grosse caisse | Caisse claire | Percussion |")
        body.append("|---|---|---|---|---|")
        for skeleton in range(SKELETONS):
            keys = f"{chr(ord('A') + skeleton * 6)}-{chr(ord('A') + skeleton * 6 + 5)}"
            body.append(
                f"| {skeleton + 1} | {keys} | `{style['kicks'][skeleton]}` | "
                f"`{style['snares'][skeleton]}` | `{style['percs'][skeleton]}` |"
            )
        body.append("")
        body.append(
            f"Charleston léger `{style['chats'][0]}` · dense `{style['chats'][1]}` · "
            f"ouvert `{style['ohat']}` · clap `{style['clap']}`"
        )
        body.append("")
    return nl.join(head + body)


def write(path):
    path = Path(path)
    path.write_text(header_text(), encoding='utf-8', newline='\n')
    return path


def main(argv=None):
    ap = argparse.ArgumentParser(description='Engendre les barres du séquenceur rythmes')
    ap.add_argument('--write', action='store_true', help='réécrit rythmes_bars.h')
    ap.add_argument('--check', action='store_true', help='valide seulement')
    ap.add_argument('--grid', metavar='STYLE', nargs='?', const='', default=None,
                    help='imprime les barres (toutes, ou un style)')
    ap.add_argument('--header', default=None, help='chemin de rythmes_bars.h')
    ap.add_argument('--doc', default=None, help='écrit la page des grilles (Markdown)')
    ap.add_argument('--cards', default=None, help='écrit le catalogue des styles (Markdown)')
    ap.add_argument('--grid-dump', default=None, help='sortie de ./rythmes_grid_test.exe --grid à joindre')
    args = ap.parse_args(argv)

    reference = Path(args.header) if args.header else \
        Path(__file__).resolve().parent.parent / 'plugins' / 'rythmes' / 'rythmes_bars.h'

    issues = problems()
    if issues:
        for issue in issues:
            print('PROBLEME ' + issue)
        return 1

    total = sum(sum(1 for c in ''.join(rows) if c in 'xX') for s in STYLES for rows in bars_of(s))
    distinct = sum(len({tuple(r) for r in bars_of(s)}) for s in STYLES)
    print(f'{len(STYLES)} styles, {len(STYLES) * VARIATIONS} variations, {distinct} distinctes, '
          f'{total} frappes')

    if args.grid is not None:
        sys.stdout.write(grid_text(args.grid or None))
        return 0

    if args.cards:
        Path(args.cards).write_text(cards_text(), encoding='utf-8', newline=chr(10))
        print('ecrit ' + args.cards)
        return 0

    if args.doc:
        if not args.grid_dump:
            print("ECHEC  --doc demande --grid-dump (la sortie du binaire C)")
            return 1
        dump = Path(args.grid_dump).read_text(encoding="utf-8")
        Path(args.doc).write_text(doc_text(dump), encoding="utf-8", newline=chr(10))
        print("ecrit " + args.doc)
        return 0
    if args.write:
        print('écrit ' + str(write(reference)))
        return 0

    if args.check or not (args.write or args.grid is not None):
        expected = header_text()
        if not reference.exists():
            print(f'ECHEC  {reference} manque (lancer --write)')
            return 1
        if reference.read_text(encoding='utf-8') != expected:
            print(f'ECHEC  {reference} diffère de ce que l\'outil engendre (lancer --write)')
            return 1
        print('OK     le fichier correspond à la description')
        return 0
    return 0


if __name__ == '__main__':
    sys.exit(main())
