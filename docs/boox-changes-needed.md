# What Boox and VoidCard would need to change

Found by reading Boox's and VoidCard's code, not by trying the live apps. None of this has been
changed: each needs a yes from the owner first. The first two and the last affect
people using Boox and VoidCard today.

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

## 2. Owners' email addresses and phone numbers are public

**Today.** Sign-up (`app/Signup/page.jsx`, line 253) saves the form into the owner's record: first
and last name, email and phone number. `firestore.rules` (line 24) lets anyone read those records
without signing in.

**Change.** Keep contact details in a separate record only the owner and the server can read, and
move the existing ones. The booking page now passes the owner's email and phone to the payment
step, so the server should look them up there instead.

## 3. A photo can replace another business's photo

**Today.** `app/[owner]/Admin/Componets/Pages/WebsiteEditor.jsx` (line 489) stores every
business's portfolio photos in one shared folder, `categories/{file name}`. If two businesses
upload a file with the same name, such as `IMG_0001.jpg`, the second takes the place of the first,
and the first business's page shows somebody else's photo.

**Change.** Store new uploads under `categories/{owner id}/{unique name}`. Photos already there keep
their addresses, so nothing needs moving.

Site Studio copies photos when a page is filled in, so later mix-ups don't reach sites built here.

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

## 7. VoidCard: a card locked with a password can still be read

**Today.** The shared database lets anyone read every column of `vcard_profiles` for any published
card (`supabase/migrations/0036_vcard_profiles.sql`, line 58), and no later migration narrows it.
The password is only checked by VoidCard's own pages. Someone who asks the database directly, with
the public key that is in every visitor's browser, would get a locked card's contents, its scrambled
password, its owner's id and the changes its owner hasn't published yet.

**Change.** Read cards on the server only: drop the `vcard_profiles_public_read` policy once every
public page uses the server's key, or keep it and only allow the columns a visitor may see, for
cards with no password. People with a locked card should pick a new password afterwards.

**Check.** With the public key, ask for `password_hash` and `sections_draft` of a locked test card.
Both should be refused.
