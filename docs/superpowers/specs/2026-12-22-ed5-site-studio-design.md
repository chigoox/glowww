# ED5 Site Studio: design

"ED5 Site Studio" is a placeholder name. The code base it starts from is Glowww.

## Intent

One ED5 account should give a service professional their card (VoidCard), their
bookings (Boox) and their website, without entering anything twice. The
website is the piece that is missing. Glowww already has the hard part of a
builder (a drag-and-drop editor, templates, an AI page generator and custom
domains), so it is the starting point.

**First audience:** service professionals: barbers, stylists, trainers. Boox and
VoidCard already hold their details, so their site can be built for them. General
small businesses can use it later, but nothing is designed for them first.

## What someone experiences

1. They sign in with their ED5 account and pick their VoidCard and Boox business.
2. A finished site appears with their name, photos, links, services, prices and
   booking. They never start from a blank page.
3. They drag to edit, or type "make it darker, put booking first".
4. The site stays live. A price changed in Boox changes on the site.
5. Visitors book without leaving the page, once Boox can take the deposit from there (see `docs/boox-changes-needed.md`). Until then "Book now" goes to Boox. Tapping the VoidCard can open the site.

## Goals

- Published pages load fast and are readable by search engines without
  running JavaScript.
- Boox stays in charge of bookings and VoidCard stays in charge of the card. The
  builder shows their data and never keeps an editable copy.
- Existing Glowww sites keep working and are moved over, not abandoned.
- Every server route that reads or changes someone's data checks who is asking.

## Non-goals

- Competing with Wix or Squarespace on feature count.
- A second booking system or a second link-in-bio inside the builder.
- Rebuilding the editor engine. Craft.js stays.

## Limits

- Boox and VoidCard are not edited. Changes they need are written up and shown to
  the owner first.
- The shared ED5 Supabase project gets no schema changes without a go-ahead. The
  builder reads `profiles.id` and `profiles.role` only, and any table of its own is
  prefixed.
- Nothing is deployed and no live payment account is touched from this work.

## Approaches considered

1. **Overhaul Glowww in place (chosen).** Keeps the editor, templates and existing
   sites. The cost is carrying old code until it is replaced piece by piece.
2. **New app, port the editor.** Cleaner start, but existing sites and the parts
   that work would have to be rebuilt before anyone gets anything.
3. **Put the builder inside VoidCard.** One login for free, but it ties the
   builder to that app's release cycle and page weight.

The owner was shown approach 1 as the design and answered with an instruction to
continue working, which is being read as a go-ahead. Approaches 2 and 3 were not
put to them separately.

## Order of work

### Stage 1: close the open routes

- One guard, `lib/routeGuard.js`: the user id comes from the verified login
  token. An id in the request can only agree with it or be refused.
- Ownership checks for sites, products, subscriptions, connected accounts and
  email records. Admin-only checks for platform-wide data.
- Prices, discounts and plan amounts are worked out on the server.
- Payout connections carry a signed, expiring `state` tied to the browser that
  started them.
- Stays public: shopper product and price checks, custom-domain lookup, analytics
  collection, signed unsubscribe links, and provider webhooks (which must present
  their secret).

### Stage 2: ED5 login and look

- ED5 tokens: crimson `#dc143c`, dark background `#0a0a0f`, cards `#12121a`,
  Inter, light and dark modes. Landing page, dashboard and editor frame.
- ED5 sign-in through the shared Supabase session, switched on by configuration so
  current Glowww logins keep working until accounts are linked.

### Stage 3: fast published sites

- Published pages are rendered to HTML on the server from the saved page, without
  the editor bundle. Only blocks that need it load JavaScript.
- Target: under 200 kB of first-load JavaScript, from about 1.08 MB today.
- Real shop and product pages in place of the placeholders.

### Stage 4: Boox and VoidCard

- Booking, services and card blocks that read live data.
- "Build my site from my card": profile, links, services and prices become a
  first draft in the editor.
- Boox only allows its booking page to be framed on ED5 domains, so sites on a
  customer's own domain show a booking link until Boox allows them.

## Left to the builder

File layout, test structure, the exact set of launch templates, and how old pages
are converted, as long as an existing published site looks the same afterwards.
