# Mobile agent debugging challenge

Run `check.mjs` on `solution.mjs` as described in `challenges/submissions/README.md`. No dependencies.

## Root causes and fixes

1. **Wrong stay total.** The starter took the first dollar amount on the checkout screen, which is the crossed-out promo price. The fix reads `room_subtotal` and `taxes_and_fees` by resource id, adds them, and checks the sum against `Total charged` on the confirmation screen.
2. **Promo modal intercepts taps.** The starter tapped the filter while the sheet was open. The fix taps `promo_dismiss` ("Not now") first if it is present, then takes a new snapshot.
3. **Stale ref after the filter tap.** The filter re-renders the list, so the hotel ref cached on the earlier screen is no longer valid. The fix takes a new snapshot after the filter tap and finds the hotel there. If a ref still goes stale before a tap, `tap` resolves the same target on `err.screen` and retries once, without restarting the flow.
4. **Two "Book" buttons.** The starter picked the first match, the sold-out Standard Queen. The fix picks the `btn_book` element that is enabled, so row order does not matter.

## Design choices

- `tap` throws when the device returns `ok: false`, so a rejected tap stops the flow at the step that failed.
- The dates, the active filter, the hotel and the number of nights are checked before "Confirm booking" is tapped.
- The hotel, room, prices and confirmation code in the result are read from the screen.
