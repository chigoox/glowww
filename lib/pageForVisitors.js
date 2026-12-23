// A saved page with everything a visitor's copy needs looked up and filled in. Server only.
import { readBusiness } from './boox';
import { bookingPage, booxNameIn } from './booxAddress';
import { withIcons } from './buttonIcons';
import { forVisitors } from './forVisitors';

// Prices are never saved in the page: each visit gets them from Boox. While it can't be
// reached the button still works, and a business that isn't there is left out.
async function withBookings(page) {
  const bookings = Object.values(page || {}).filter(({ type }) => type?.resolvedName === 'Booking');
  const asked = new Map();
  await Promise.all(bookings.map(async (block) => {
    const business = booxNameIn(block.props.business);
    if (!asked.has(business)) asked.set(business, business ? readBusiness(business).catch(() => ({ name: '', booking: bookingPage(business), services: [], addOns: [] })) : null);
    block.props.shown = await asked.get(business);
    if (!block.props.shown) block.hidden = true;
  }));
  return page;
}

export const pageForVisitors = async (saved, options) => withBookings(await withIcons(forVisitors(saved, options)));
