export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { adminDb } from '@/lib/firebaseAdmin';
import Stripe from 'stripe';
import { namesOf, plainText, unpriced } from '@/lib/productForm';
import { isDocId, readJson, refuse, requireUser } from '@/lib/routeGuard';
import { writeProduct } from '@/lib/productCost';
import { productNotSaved } from '@/lib/stripeFailure';

export async function POST(request) {
  try {
    const body = await readJson(request);
    const { user, response } = await requireUser(request);
    if (response) return response;
    // Who sells it, when it was added, what it is in Stripe and the stock held
    // for unpaid orders are not up for editing.
    const { id, userId: _seller, created: _created, reserved: _reserved, stripeProductId: _stripeId, stripeDefaultPriceId: _priceId, ...productData } = body.productData || {};
    if (!isDocId(id)) return refuse('BAD_REQUEST', 'Missing productData.id');
    const priceless = unpriced(productData);
    if (priceless) return refuse('BAD_REQUEST', `Set a price for "${priceless.title}"`);

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      return new Response(JSON.stringify({ error: 'Missing STRIPE_SECRET_KEY' }), { status: 500 });
    }
    const stripe = new Stripe(stripeKey, { apiVersion: '2024-06-20' });

    // Fetch current Firestore doc to know existing Stripe IDs
    const docSnap = await adminDb.collection('products').doc(id).get();
    if (!docSnap.exists) {
      return new Response(JSON.stringify({ error: 'Product not found' }), { status: 404 });
    }
    const existing = docSnap.data() || {};
    if (existing.userId !== user.uid) return refuse('FORBIDDEN_PRODUCT', 'This product belongs to another shop');
    const stripeProductId = existing.stripeProductId;
    if (Array.isArray(productData.variants)) {
      const held = new Map((existing.variants || []).map((variant) => [variant.id, variant.reserved]));
      productData.variants = productData.variants.map(({ reserved: _held, ...variant }) => (
        held.get(variant.id) === undefined ? variant : { ...variant, reserved: held.get(variant.id) }
      ));
    }

    // Upsert Stripe product
    let stripeProduct = null;
    // Only allow public HTTP(S) URLs for Stripe product images
    const images = Array.isArray(productData.images)
      ? productData.images.filter(u => typeof u === 'string' && /^https?:\/\//i.test(u)).slice(0, 8)
      : [];
    const metadata = {
      userId: user.uid,
      category: productData?.metadata?.category || '',
      tags: namesOf(productData?.metadata?.tags).join(', ').slice(0, 500),
      hasVariants: String(!!productData?.hasVariants),
      sku: productData?.sku || '',
      barcode: productData?.barcode || '',
    };
    if (stripeProductId) {
      stripeProduct = await stripe.products.update(stripeProductId, {
        name: productData.name || 'Untitled product',
        active: !!productData.active,
        description: plainText(productData.description),
        images,
        metadata,
      });
    } else {
      stripeProduct = await stripe.products.create({
        name: productData.name || 'Untitled product',
        active: !!productData.active,
        description: plainText(productData.description) || undefined,
        images,
        metadata,
      });
    }

    const currency = (productData.currency || existing.currency || 'usd').toLowerCase();
    let stripeDefaultPriceId = existing.stripeDefaultPriceId;

    // Price/variant sync
    if (productData.hasVariants && Array.isArray(productData.variants)) {
      const nextVariants = [];
      for (const v of productData.variants) {
        const unitAmount = Math.round(Number(v?.price || 0) * 100);
        if (!unitAmount || unitAmount < 1) continue;
        if (v.stripePriceId) {
          // Get existing price to see if amount changed (Stripe prices immutable)
          let needsNew = true;
          try {
            const current = await stripe.prices.retrieve(v.stripePriceId);
            if (current && current.product === stripeProduct.id && current.unit_amount === unitAmount && current.currency === currency) {
              needsNew = false;
            }
          } catch {}
          if (needsNew) {
            const price = await stripe.prices.create({
              product: stripeProduct.id,
              unit_amount: unitAmount,
              currency,
              nickname: v.title || undefined,
              active: v.active !== false,
              metadata: {
                ...metadata,
                variantId: v.id || '',
                title: v.title || '',
                options: JSON.stringify(v.options || []),
                sku: v.sku || '',
              }
            });
            v.stripePriceId = price.id;
          }
        } else {
          const price = await stripe.prices.create({
            product: stripeProduct.id,
            unit_amount: unitAmount,
            currency,
            nickname: v.title || undefined,
            active: v.active !== false,
            metadata: {
              ...metadata,
              variantId: v.id || '',
              title: v.title || '',
              options: JSON.stringify(v.options || []),
              sku: v.sku || '',
            }
          });
          v.stripePriceId = price.id;
        }
        nextVariants.push(v);
      }
      productData.variants = nextVariants;
      // No default_price for variant-mode
      stripeDefaultPriceId = undefined;
    } else {
      // Single price
      const unitAmount = Math.round(Number(productData?.metadata?.price || 0) * 100);
      if (unitAmount && unitAmount > 0) {
        let needsNew = true;
        if (stripeDefaultPriceId) {
          try {
            const current = await stripe.prices.retrieve(stripeDefaultPriceId);
            if (current && current.unit_amount === unitAmount && current.currency === currency) {
              needsNew = false;
            }
          } catch {}
        }
        if (needsNew) {
          const price = await stripe.prices.create({
            product: stripeProduct.id,
            unit_amount: unitAmount,
            currency,
            nickname: productData?.name || undefined,
            active: productData?.active !== false,
            metadata,
          });
          stripeDefaultPriceId = price.id;
          await stripe.products.update(stripeProduct.id, { default_price: stripeDefaultPriceId });
        }
      }
    }

    await writeProduct(adminDb, docSnap.ref, {
      ...productData,
      stripeProductId: stripeProduct.id,
      ...(stripeDefaultPriceId ? { stripeDefaultPriceId } : {}),
      updatedAt: new Date().toISOString(),
    }, existing);

    return new Response(JSON.stringify({ success: true, id, stripeProductId: stripeProduct.id, stripeDefaultPriceId }), { status: 200 });
  } catch (e) {
    return productNotSaved(e);
  }
}
