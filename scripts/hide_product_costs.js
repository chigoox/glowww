#!/usr/bin/env node
// Run once after going live: takes what each older product costs its seller out
// of public view. Products saved since then are already private.
//
// Usage: node scripts/hide_product_costs.js          counts them and changes nothing
//        node scripts/hide_product_costs.js --apply  moves them
import { adminDb } from '../lib/firebaseAdmin.js';
import { hideSavedCosts } from '../lib/productCost.js';

if (!adminDb) {
  console.error('Set FIREBASE_SERVICE_ACCOUNT_BASE64 or GOOGLE_APPLICATION_CREDENTIALS first.');
  process.exit(1);
}

const apply = process.argv.includes('--apply');
const found = await hideSavedCosts(adminDb, { onlyCount: !apply });
console.log(apply ? `Moved ${found} cost prices out of public view.` : `${found} products show their cost price. Add --apply to hide them.`);
process.exit(0);
