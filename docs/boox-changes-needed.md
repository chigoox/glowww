# What Boox and VoidCard would need to change

Found by reading Boox's and VoidCard's code, not by trying the live apps. Each change needs a yes
from the owner before it goes live. This repo is public, so security findings are not described here.

## 1. Paying from a booking page shown inside another page

**Today.** Every booking ends in `bookNow` (`app/Calendar/Booking.jsx`, line 357), which sends its
own window to Stripe's payment page. When Boox is shown inside another page, that window is the
small frame. Stripe advises against putting its checkout inside a frame, and as far as we know its
payment page refuses to load there, so the customer would see an empty box instead of a way to pay.

VoidCard shows Boox this way (`components/sections/BookingSectionClient.tsx`), so bookings made on
a card may be stopping at the payment step now. **Check first:** make a test booking from a
VoidCard, up to the payment page.

**Change.** When the address has `embed=1`, open the payment page in the whole window
(`window.top.location.href`). VoidCard's frame also needs `allow-top-navigation-by-user-activation`
in its `sandbox` list. If the browser no longer counts the customer's click by the time Boox
answers, show a "Pay the deposit" link to press instead.

**In Site Studio afterwards.** Set `NEXT_PUBLIC_BOOX_IN_PAGE=1`. Until then "Book now" goes to the
full Boox page.

## 2. Owner details in Boox

Being handled in the Boox repo.

## 3. Photo uploads in Boox

Being handled with the owner. Photos already on a Site Studio page are copies, so they are not affected.

## 4. Booking inside customers' own websites

**Today.** `next.config.mjs` (line 18) lets only `*.ed5enterprise.com` and `booxlit.com` show a
Boox page inside their own.

**Change.** After the first change, allow any website to show `/{owner}/Booking` when the address
has `embed=1`. Keep the present list for every other page, above all the admin pages.

**In Site Studio afterwards.** Update `FRAMED_BY` in `lib/booxAddress.js`.

## 5. A link that opens one service

**Today.** The booking page reads `embed`, `theme` and `preview` from its address, but not a
service. Every "Book now" opens the full list.

**Change.** Read `service={id}` and start with it picked. Site Studio could then put a Book button
beside each price.

## 6. A public answer with only what customers may see

**Today.** Site Studio reads the `Owners` and `Services` records straight from Boox's database and
passes on only what a customer sees.

**Change.** Add a route, for example `GET /api/public/business?name=`, with the name, services,
prices, times, hours, contact details and photos.

**In Site Studio afterwards.** Only `lib/boox.js` changes.

## 7. Cards in VoidCard

Being handled in the VoidCard repo.
