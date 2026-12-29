/* Adapter for the stable 3.3.3 SDK documented op1_fx_t interface.
 * Original DSP implementation lives in az_drive.c. No imported core services.
 * Host syntax check only; actual Blackfin execution is not qualified. */
#include "op1_plugin.h"
#include "az_drive.h"

static void drive_init(int pos) { (void)pos; }
static void drive_render(int pos, int16_t *buf, const int16_t *params) {
    if (pos < 0 || pos > 2 || !buf || !params) return;
    az_drive_block(buf, pos, (uint32_t)op1_fx_param_q15(params, 0),
        (uint32_t)op1_fx_param_q15(params, 1));
}
const op1_fx_t FX_az_drive = { .init = drive_init, .render = drive_render,
    .press = { OP1_PRESS_NONE, OP1_PRESS_NONE, OP1_PRESS_NONE, OP1_PRESS_NONE } };
