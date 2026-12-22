/**
 * StayBook booking agent (Track 1: mobile-agent-debug).
 *
 * Each target is resolved from a fresh snapshot by meaning (resource id, text,
 * enabled state), never by a remembered ref. Unexpected states throw.
 */

const HOTEL = "Harborview Hotel";
const NIGHTS = 3;

const byRes = (name, text) => (el) =>
  el.res === `com.staybook.app:id/${name}` && (text === undefined || el.text === text);

function need(screen, match, label) {
  const el = screen.elements.find(match);
  if (!el) throw new Error(`${label} not found on seq ${screen.seq} (${screen.name})`);
  return el;
}

/** Tap a target. If its ref went stale, re-resolve on err.screen and retry once. */
function tap(device, screen, match, label) {
  const attempt = (current) =>
    device.tap({ ref: need(current, match, label).ref, seq: current.seq });

  let result;
  try {
    result = attempt(screen);
  } catch (err) {
    if (err?.code !== "stale_ref") throw err;
    result = attempt(err.screen);
  }
  if (!result.ok) throw new Error(`Tap on ${label} rejected: ${result.reason}`);
}

/** Read one field by resource id and return the pattern's capture groups. */
function read(screen, name, pattern) {
  const { text } = need(screen, byRes(name), name);
  const match = text.match(pattern);
  if (!match) throw new Error(`Unexpected ${name} text: "${text}"`);
  return match.slice(1);
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

export function bookStay(device) {
  // Bug 2: dismiss the promo sheet before touching anything underneath it.
  let screen = device.snapshot();
  if (screen.elements.some(byRes("promo_dismiss"))) {
    tap(device, screen, byRes("promo_dismiss"), "Not now");
    screen = device.snapshot();
  }

  read(screen, "search_dates", /^Oct 12 to Oct 15 \(3 nights\)$/);
  tap(device, screen, byRes("chip_free_cancel"), "Free cancellation filter");

  // Bug 3: the filter re-rendered the list, so resolve the hotel on the new screen.
  screen = device.snapshot();
  read(screen, "chip_free_cancel", /\(Active\)/);
  tap(device, screen, byRes("hotel_card_title", HOTEL), HOTEL);

  // Bug 4: both buttons say "Book"; only the available room's button is enabled.
  screen = device.snapshot();
  const isBook = byRes("btn_book");
  tap(device, screen, (el) => isBook(el) && el.enabled, "enabled Book button");

  // Bug 1: read the stay subtotal and taxes from their own fields.
  screen = device.snapshot();
  const [hotel] = read(screen, "checkout_hotel", /^(.+)$/);
  const [room] = read(screen, "checkout_room", /^(.+?), Oct 12 to Oct 15/);
  const [subtotal, nights] = read(
    screen,
    "room_subtotal",
    /^\$(\d+) total for (\d+) nights$/
  ).map(Number);
  const [taxes] = read(screen, "taxes_and_fees", /^\+ \$(\d+) taxes and fees$/).map(Number);
  const total = subtotal + taxes;
  check(
    hotel === HOTEL && nights === NIGHTS,
    `Wrong stay at checkout: ${hotel}, ${nights} nights`
  );
  tap(device, screen, byRes("btn_confirm"), "Confirm booking");

  // Compare the amount actually charged with what checkout promised.
  screen = device.snapshot();
  const [charged] = read(screen, "confirm_grand_total", /^Total charged: \$(\d+)$/).map(Number);
  const [confirmationCode] = read(screen, "confirm_code", /#([A-Z0-9-]+)/);
  check(charged === total, `Charged $${charged}, but checkout showed $${total}`);

  return {
    hotel,
    room,
    nights,
    roomSubtotalUsd: subtotal,
    taxesUsd: taxes,
    totalUsd: total,
    confirmationCode,
  };
}
