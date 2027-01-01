#include "op1_storage.h"
#include "storage_policy.h"

int op1_storage_init(Op1Storage *st, SdCard *card, int sd_present) {
    st->card = card;
    st->sd_present = sd_present ? 1 : 0;
    st->next_take = 0;
    return st->sd_present ? 0 : 1;
}

int op1_storage_record_begin(Op1Storage *st, char *path, size_t n) {
    if (!st->sd_present || !st->card) return 1;
    int rc = policy_route_recording(path, n, 1, ++st->next_take);
    return rc == 0 ? 0 : 1;
}
