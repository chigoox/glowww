'use client';
import dynamic from 'next/dynamic';
import { authFetch } from '@/lib/authFetch';
import { dropUnpaidOrder, finishOrder, openPayment, readReturn } from '@/lib/checkout';
import { money } from '@/lib/format';
import React, { createContext, useContext, useCallback, useMemo, useRef, useEffect, useState } from 'react';
import { v4 as uuid } from 'uuid';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc, collection, query, where, limit, getDocs, addDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { alsoLike, categoriesIn } from '@/lib/suggestions';

/**
 * CartContext: client-side cart state with persistence, discount codes, analytics, and cross-sell.
 * This first pass is client-only; server sync & inventory validation can be added later.
 */

// Replace single STORAGE_KEY with per-site key helper
const BASE_CART_STORAGE_KEY = 'glow_cart_v1';
const STORAGE_VERSION = 1;
const cartStorageKey = (siteId) => `${BASE_CART_STORAGE_KEY}__${siteId || 'global'}`;

const OrderThanks = dynamic(() => import('@/app/Components/user/Cart/OrderThanks'), { ssr: false });

const CartContext = createContext(null);

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
};

// For a page that belongs to someone's site: the cart buys from that seller for as
// long as the page is open. `site` is { id, userId }, or null while it loads.
export function useShop(site) {
  const { setSiteScope, setSellerUserId } = useCart();
  const siteId = site?.id || null;
  const sellerId = site?.userId || null;
  useEffect(() => {
    setSiteScope(siteId);
    setSellerUserId(sellerId);
    return () => { setSiteScope(null); setSellerUserId(null); };
  }, [siteId, sellerId, setSiteScope, setSellerUserId]);
}

const safeParse = (raw) => { try { return JSON.parse(raw); } catch { return null; } };

export function CartProvider({ children }) {
  const [items, setItems] = useState([]); // line items { id, productId, variantId, qty, price, lineUpdatedAt }
  const clientIdRef = useRef(typeof window !== 'undefined' ? (localStorage.getItem('glow_cart_client_id') || (()=>{ const id='c_'+Math.random().toString(36).slice(2); try{ localStorage.setItem('glow_cart_client_id', id);}catch{} return id; })()) : 'server');
  const pendingRemovalsRef = useRef(new Set());
  const [lastValidation, setLastValidation] = useState(null); // stores full validation response
  const [highlightLines, setHighlightLines] = useState(new Set()); // transient highlight keys productId::variantId
  const heartbeatTimerRef = useRef(null);
  const [announceQueue, setAnnounceQueue] = useState([]); // accessibility messages
  const [allowedProviders, setAllowedProviders] = useState({ stripe:true, paypal:true });
  const [currency, setCurrency] = useState('USD');
  // Multiple applied discount codes (stacking handled server-side). Each: { code, type, amount, stackable?, nonStackingGroup? }
  const [appliedCodes, setAppliedCodes] = useState([]);
  const [loadingDiscounts, setLoadingDiscounts] = useState(false);
  const [userId, setUserId] = useState(null);
  const [siteScope, setSiteScope] = useState(null); // optional site id for site-level discounts
  const [sellerUserId, setSellerUserId] = useState(null); // owning seller (required for ecommerce)
  const [sellerConnected, setSellerConnected] = useState(undefined); // undefined = unknown, boolean once checked
  const analyticsBuffer = useRef([]);
  const flushTimer = useRef(null);
  const LOCAL_EVENTS_KEY = 'glow_cart_events_buffer_v1';

  // Load any locally buffered analytics events (unauthenticated/offline) on mount
  useEffect(()=>{ if(typeof window==='undefined') return; try { const raw=localStorage.getItem(LOCAL_EVENTS_KEY); if(raw){ const arr=JSON.parse(raw); if(Array.isArray(arr)) analyticsBuffer.current.push(...arr); localStorage.removeItem(LOCAL_EVENTS_KEY); } } catch{} },[]);

  // Load persisted (site-specific) whenever siteScope changes (or on mount)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = localStorage.getItem(cartStorageKey(siteScope));
    if (!raw) { setItems([]); setAppliedCodes([]); return; }
    const data = safeParse(raw);
    if (!data || data.version !== STORAGE_VERSION) { setItems([]); setAppliedCodes([]); return; }
    setItems(Array.isArray(data.items) ? data.items : []);
    setAppliedCodes(Array.isArray(data.appliedCodes) ? data.appliedCodes : (data.appliedCode ? [data.appliedCode] : []));
    setCurrency(data.currency || 'USD');
  }, [siteScope]);

  // Persist to site-specific key
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const payload = { version: STORAGE_VERSION, items, appliedCodes, currency };
    try { localStorage.setItem(cartStorageKey(siteScope), JSON.stringify(payload)); } catch {}
  }, [items, appliedCodes, currency, siteScope]);

  // Auth watch (for discount fetch scope)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUserId(u?.uid || null));
    return () => unsub();
  }, []);

  const subtotal = useMemo(() => items.reduce((sum, it) => sum + it.price * it.qty, 0), [items]);

  const discountAmount = useMemo(() => {
    if (!appliedCodes.length) return 0;
    // Simple client-side optimistic sum (server authoritative); each fixed amount is currency units.
    let acc = 0;
    appliedCodes.forEach(c => {
      let thisAmt = 0;
      if (c.type === 'Percent') thisAmt = Math.round(subtotal * (c.amount / 100));
      else thisAmt = Math.round(c.amount * 100);
      const remaining = subtotal - acc;
      if (remaining <= 0) return;
      acc += Math.min(thisAmt, remaining);
    });
    return acc;
  }, [appliedCodes, subtotal]);

  // In cents once the shop has said this cart needs delivering, otherwise null.
  const delivery = items.length && lastValidation?.needsDelivery ? lastValidation.delivery : null;
  const total = Math.max(subtotal - discountAmount, 0) + (delivery || 0);
  const formatMoney = useCallback((cents) => money(cents || 0, currency), [currency]);

  // Flush analytics buffer to Firestore (if authed) else persist locally
  const flushAnalytics = useCallback(async () => {
    const events = analyticsBuffer.current.splice(0, analyticsBuffer.current.length);
    flushTimer.current = null;
    if(!events.length) return;
    try {
      if(!userId) {
        if(typeof window!=='undefined') {
          const existing = (()=>{ try { return JSON.parse(localStorage.getItem(LOCAL_EVENTS_KEY)||'[]'); } catch { return []; }})();
          localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify([...existing, ...events]));
        }
        return;
      }
      const batchCol = collection(db, 'users', userId, 'cartEventBatches');
      await addDoc(batchCol, { events, count: events.length, createdAt: serverTimestamp(), version: 1 });
    } catch (e) {
      analyticsBuffer.current.unshift(...events);
    }
  }, [userId]);

  // Analytics emit (buffer & schedule flush)
  const emitEvent = useCallback((name, payload = {}) => {
    // Auto-enrich analytics payload with multi-tenant context
    const evt = { name, payload: { ...payload, sellerUserId: sellerUserId || null, siteId: siteScope || null }, ts: Date.now() };
    analyticsBuffer.current.push(evt);
    // Debounce to 10s, or flush immediately if buffer large (>40)
    if(analyticsBuffer.current.length > 40) {
      if(flushTimer.current) { clearTimeout(flushTimer.current); flushTimer.current = null; }
      flushAnalytics();
      return;
    }
    if(!flushTimer.current) {
      flushTimer.current = setTimeout(()=>{ flushAnalytics(); }, 10000);
    }
  }, [flushAnalytics, sellerUserId, siteScope]);

  // Flush when userId appears (e.g., login after buffering)
  useEffect(()=>{ if(userId && analyticsBuffer.current.length) flushAnalytics(); }, [userId, flushAnalytics]);

  // Item helpers
  const addItem = useCallback((product, options = {}) => {
    setItems(prev => {
      const idx = prev.findIndex(p => p.productId === product.id && p.variantId === (options.variantId || null));
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + (options.qty || 1), lineUpdatedAt: Date.now() };
        return next;
      }
      return [
        ...prev,
        {
          id: uuid(),
            productId: product.id,
          title: product.name || product.title || 'Untitled',
          variantId: options.variantId || null,
          options: options.options || {},
          image: (product.images && product.images[0]) || product.image || options.image || '',
          price: product.price, // expecting cents (ShopFlexBox maps to cents)
          qty: options.qty || 1,
          lineUpdatedAt: Date.now(),
          meta: options.meta || {}
        }
      ];
    });
    emitEvent('cart_add', { productId: product.id, variantId: options.variantId || null, qty: options.qty || 1 });
    try { window.dispatchEvent(new CustomEvent('glow_cart_item_added', { detail: { productId: product.id } })); } catch {}
  enqueueAnnounce(`Added ${product.name || product.title || 'item'} to cart`);
  }, [emitEvent]);

  const updateQty = useCallback((lineId, qty) => {
    setItems(prev => prev.map(it => {
      if(it.id !== lineId) return it;
      const nextQty = Math.max(1, qty);
      if(typeof it.stock === 'number' && it.stock >= 0) {
        return { ...it, qty: Math.min(nextQty, it.stock), lineUpdatedAt: Date.now() };
      }
      return { ...it, qty: nextQty, lineUpdatedAt: Date.now() };
    }));
    emitEvent('cart_update_quantity', { lineId, qty });
  enqueueAnnounce('Updated quantity');
  }, [emitEvent]);

  const removeItem = useCallback((lineId) => {
    setItems(prev => prev.filter(it => {
      if(it.id === lineId) {
        const key = `${it.productId}::${it.variantId||''}`;
        pendingRemovalsRef.current.add(key);
      }
      return it.id !== lineId;
    }));
    emitEvent('cart_remove', { lineId });
  enqueueAnnounce('Item removed');
  }, [emitEvent]);

  // Re-add a previously removed line item (Undo support). Generates a new line id.
  const reAddLineItem = useCallback((line) => {
    if(!line) return;
    addItem({ id: line.productId, name: line.title, price: line.price, images: line.image ? [line.image] : [] }, { qty: line.qty, variantId: line.variantId, meta: line.meta });
    emitEvent('cart_undo_remove', { productId: line.productId, variantId: line.variantId || null });
  enqueueAnnounce('Undo removal');
  }, [addItem, emitEvent]);

  const clearCart = useCallback(() => {
    setItems(prev => { prev.forEach(it => pendingRemovalsRef.current.add(`${it.productId}::${it.variantId||''}`)); return []; });
  setAppliedCodes([]); emitEvent('cart_clear');
  enqueueAnnounce('Cart cleared');
  }, [emitEvent]);

  // The shop's server knows its codes; the browser only ever learns about one it asked for.
  const applyCode = useCallback(async (codeInput) => {
    const typed = codeInput.trim().toLowerCase();
    if (appliedCodes.some(ac => ac.code.toLowerCase() === typed)) return { ok: false, reason: 'duplicate' };
    setLoadingDiscounts(true);
    try {
      const res = await fetch('/api/cart/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: siteScope,
          items: items.map(i => ({ productId: i.productId, variantId: i.variantId, qty: i.qty, price: i.price })),
          discounts: [...appliedCodes.map(c => ({ code: c.code })), { code: typed }]
        })
      });
      const data = await res.json();
      const found = data.discounts?.find(c => c.code.toLowerCase() === typed);
      if (!found) return { ok: false, reason: data.rejected?.find(r => r.code === typed)?.reason || 'unavailable' };
      setAppliedCodes(data.discounts);
      emitEvent('cart_apply_promo', { code: found.code, type: found.type });
      enqueueAnnounce(`Applied code ${found.code}`);
      return { ok: true, code: found };
    } catch {
      return { ok: false, reason: 'unavailable' };
    } finally { setLoadingDiscounts(false); }
  }, [items, appliedCodes, siteScope, emitEvent]);

  const removeCode = useCallback((code) => {
    setAppliedCodes(prev => prev.filter(c => c.code !== code));
    emitEvent('cart_remove_promo', { code });
  enqueueAnnounce(`Removed code ${code}`);
  }, [emitEvent]);

  // "You may also like": this seller's other products from the categories in the cart.
  const [related, setRelated] = useState([]);
  const wantedKey = JSON.stringify(categoriesIn(items).slice(0, 10).sort());
  useEffect(() => {
    const categories = JSON.parse(wantedKey);
    if (!sellerUserId || !categories.length) { setRelated([]); return; }
    let current = true;
    getDocs(query(collection(db, 'products'), where('userId', '==', sellerUserId), where('metadata.category', 'in', categories), limit(40)))
      .then((snap) => { if (current) setRelated(snap.docs.map((d) => ({ ...d.data(), id: d.id }))); })
      .catch((error) => console.error('Suggestions could not be loaded', error));
    return () => { current = false; };
  }, [wantedKey, sellerUserId]);
  const crossSellItems = useMemo(() => alsoLike(related, items), [related, items]);

  // Server validation helper
  const validateCart = useCallback(async ()=>{
    try {
      const payload = { siteId: siteScope, items: items.map(i => ({ productId: i.productId, variantId: i.variantId, qty: i.qty, price: i.price })), discounts: appliedCodes.map(c => ({ code: c.code })) };
      const res = await fetch('/api/cart/validate', { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json();
      if(!res.ok || !data.ok) return { ok:false };
  setLastValidation(data);
  if (data.currency) setCurrency(data.currency);
  if(Array.isArray(data.rejected)) data.rejected.forEach(r => emitEvent('cart_promo_rejected', { code: r.code, reason: r.reason }));
  if(data.changed) emitEvent('cart_validate_changed', { removed: data.removedItemIds?.length || 0, adjustments: data.adjustments?.length || 0 });
      return data;
    } catch { return { ok:false }; }
  }, [items, appliedCodes, siteScope]);

  const [pendingNotice, setPendingNotice] = useState(null); // { type:'validation', data }

  // Checks the cart, opens an order and goes to the payment page. Throws with
  // words for the shopper when it can't.
  const beginCheckout = useCallback(async ({ note } = {}) => {
    emitEvent('cart_checkout_clicked', { provider: 'stripe', subtotal, total });
    // An earlier try may still be holding the last one in stock.
    await dropUnpaidOrder(siteScope);
    const validation = await validateCart();
    if (!validation.ok) throw new Error('We could not check your cart. Try again in a minute.');
    if (validation.changed) {
      validation.adjustments.forEach((adjustment) => emitEvent('cart_inventory_adjustment', { provider: 'stripe', ...adjustment }));
      setItems(validation.items.map((line) => ({ id: uuid(), productId: line.productId, title: line.title, variantId: line.variantId, image: line.image, price: line.price, qty: line.qty, stock: typeof line.stock === 'number' ? line.stock : undefined, meta: {} })));
      setAppliedCodes(validation.discounts);
      setPendingNotice({ type: 'validation', data: validation });
      setHighlightLines(new Set(validation.items.map((line) => `${line.productId}::${line.variantId || ''}`)));
      setTimeout(() => setHighlightLines(new Set()), 5000);
      return;
    }
    try {
      const { order, url } = await openPayment({ siteId: siteScope, sellerUserId, userId, items: validation.items, codes: appliedCodes.map(({ code }) => code), note });
      emitEvent('order_created', { provider: 'stripe', orderId: order.orderId, total: order.total });
      window.location.href = url;
    } catch (error) {
      emitEvent('cart_checkout_error', { provider: 'stripe', message: error.message });
      throw error;
    }
  }, [appliedCodes, subtotal, total, emitEvent, validateCart, userId, sellerUserId, siteScope]);

  // Back from the payment page: empty the cart that was paid for, or let go of
  // the stock an unpaid order was holding.
  const [paidOrder, setPaidOrder] = useState(null); // its number
  useEffect(() => {
    if (!siteScope) return;
    const back = readReturn(window.location.href);
    if (!back) return;
    window.history.replaceState(window.history.state, '', back.address);
    if (back.outcome === 'cancelled') { dropUnpaidOrder(siteScope); return; }
    const number = finishOrder(siteScope);
    if (!number) return;
    clearCart();
    setPaidOrder(number);
  }, [siteScope, clearCart]);

  // Helper function to check if we're on a published page
  const isOnPublishedPage = () => {
    if (typeof window === 'undefined') return false;
    const pathname = window.location.pathname;
    // Published pages follow the pattern /u/[username]/[site]/*
    return /^\/u\/[^/]+\/[^/]+(?:\/.*)?$/.test(pathname);
  };

  // Throttled heartbeat with single-tab leader election (aligned to 5 min server interval)
  // Only runs when user is on a published page with cart items
  useEffect(()=>{
    if(!userId || !items.length || !isOnPublishedPage()) return;
    const LEADER_KEY = 'glow_cart_hb_leader_v1';
    const LEADER_TTL = 5 * 60 * 1000; // 5 minutes matches server write window
    const INTERVAL = 5 * 60 * 1000; // attempt exactly every 5 minutes
    const SESSION_SENT_KEY = 'glow_cart_hb_last_sent_v1'; // per-tab/session localStorage timestamp
    const clientId = clientIdRef.current;

    const claim = () => {
      try {
        const now = Date.now();
        const raw = localStorage.getItem(LEADER_KEY);
        if(raw) {
          const d = JSON.parse(raw);
          if(d.id === clientId || d.expires < now) {
            localStorage.setItem(LEADER_KEY, JSON.stringify({ id: clientId, expires: now + LEADER_TTL }));
            return true;
          }
          return d.id === clientId;
        } else {
          localStorage.setItem(LEADER_KEY, JSON.stringify({ id: clientId, expires: now + LEADER_TTL }));
          return true;
        }
      } catch { return false; }
    };

    const isLeader = () => {
      try {
        const now = Date.now();
        const raw = localStorage.getItem(LEADER_KEY);
        if(!raw) return claim();
        const d = JSON.parse(raw);
        if(d.expires < now) return claim();
        return d.id === clientId;
      } catch { return claim(); }
    };

    const send = () => {
      // Local guard so we don't spam on rapid remounts within interval
      try {
        const lastSent = parseInt(localStorage.getItem(SESSION_SENT_KEY)||'0',10);
        const now = Date.now();
        if(now - lastSent < INTERVAL - 5000) { // allow 5s early refresh window
          return; // already sent recently this session
        }
        if(isLeader()) {
          authFetch('/api/cart/heartbeat', { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify({ userId, siteId: siteScope || null }) }).catch(()=>{});
          localStorage.setItem(SESSION_SENT_KEY, String(now));
          emitEvent('cart_abandoned_heartbeat', { itemCount: items.length, leader:true, siteId: siteScope });
        } else {
          emitEvent('cart_abandoned_heartbeat', { itemCount: items.length, leader:false, siteId: siteScope });
        }
      } catch {}
    };

    send();
    const interval = setInterval(send, INTERVAL);
    return () => { clearInterval(interval); };
  }, [items, userId, emitEvent, siteScope]);

  // Which ways to pay this seller offers here
  useEffect(()=>{
    let cancelled=false;
    const show = ({ connected=false, accepts }) => {
      if(cancelled) return;
      setSellerConnected(connected);
      setAllowedProviders({ stripe:!!accepts?.stripe, paypal:!!accepts?.paypal });
    };
    if(!sellerUserId) { show({}); return; }
    fetch(`/api/connect/stripe/account?${new URLSearchParams({ userId: sellerUserId, siteId: siteScope || '' })}`)
      .then(res => res.ok ? res.json() : {}).catch(() => ({})).then(show);
    return ()=>{ cancelled=true; };
  }, [sellerUserId, siteScope]);

  // Accessibility announcement helper
  const enqueueAnnounce = useCallback((msg) => {
    setAnnounceQueue(q => [...q.slice(-5), msg]);
  }, []);

  // Provide merged announcement string (last message takes precedence)
  const liveMessage = useMemo(()=> announceQueue.slice(-1)[0] || '', [announceQueue]);

  // Load persisted cart config (for components needing defaults before NavBar loads)
  const [persistedConfig, setPersistedConfig] = useState(null);
  useEffect(()=>{ if(typeof window==='undefined') return; try { const raw = localStorage.getItem('glow_cart_config_v1'); if(raw) setPersistedConfig(JSON.parse(raw)); } catch{} },[]);
  // Guest -> Auth merge state
  const mergedUserRef = useRef(null);
  useEffect(()=>{ if(!userId) mergedUserRef.current = null; }, [userId]);

  // Guest → Auth merge effect: when user logs in, pull server cart, merge quantities, push merged
  useEffect(()=>{
    if(!userId) return; // only when logged in
    if(mergedUserRef.current === userId) return; // already merged for this user
    let cancelled = false;
    (async () => {
      try {
        const cartRef = doc(db, 'users', userId, 'commerce', siteScope ? `cart__${siteScope}` : 'activeCart');
        const snap = await getDoc(cartRef).catch(()=>null);
        const serverItems = snap?.exists() && Array.isArray(snap.data().items) ? snap.data().items : [];
        if(cancelled) return;
        if(!serverItems.length && !items.length) { mergedUserRef.current = userId; return; }
        const same = serverItems.length && items.length && serverItems.length === items.length && serverItems.every(si => {
          const li = items.find(it => it.productId === si.productId && (it.variantId||null) === (si.variantId||null));
            return !!li && li.qty === si.qty;
        });
        if(same) {
          const normalized = serverItems.map(si => ({ id: uuid(), productId: si.productId, variantId: si.variantId||null, title: (items.find(i=>i.productId===si.productId && (i.variantId||null)===(si.variantId||null))?.title) || 'Item', image: (items.find(i=>i.productId===si.productId && (i.variantId||null)===(si.variantId||null))?.image) || '', price: si.price, qty: si.qty, lineUpdatedAt: si.lineUpdatedAt || Date.now(), meta: (items.find(i=>i.productId===si.productId && (i.variantId||null)===(si.variantId||null))?.meta) || {}, siteId: siteScope || null }));
          setItems(normalized);
          mergedUserRef.current = userId;
          emitEvent('cart_merge_skipped_duplicate', { lineCount: normalized.length, siteId: siteScope });
          return;
        }
        const now = Date.now();
        const map = {};
        serverItems.forEach(si => { const key = `${si.productId}::${si.variantId||''}`; map[key] = { productId: si.productId, variantId: si.variantId||null, qty: si.qty, price: si.price, lineUpdatedAt: si.lineUpdatedAt || now }; });
        items.forEach(li => { const key = `${li.productId}::${li.variantId||''}`; if(map[key]) { map[key].qty += li.qty; map[key].lineUpdatedAt = now; } else { map[key] = { productId: li.productId, variantId: li.variantId||null, qty: li.qty, price: li.price, lineUpdatedAt: li.lineUpdatedAt || now }; } });
        const merged = Object.values(map).map(m => ({ id: uuid(), productId: m.productId, variantId: m.variantId, title: (items.find(i=>i.productId===m.productId && i.variantId===m.variantId)?.title) || 'Item', image: (items.find(i=>i.productId===m.productId && i.variantId===m.variantId)?.image) || '', price: m.price, qty: m.qty, lineUpdatedAt: m.lineUpdatedAt, meta: (items.find(i=>i.productId===m.productId && i.variantId===m.variantId)?.meta) || {}, siteId: siteScope || null }));
        setItems(merged);
        mergedUserRef.current = userId;
        emitEvent('cart_merged_guest_to_user', { serverCount: serverItems.length, guestCount: items.length, mergedCount: merged.length, siteId: siteScope });
        // Immediate sync push
  const payload = { userId, clientId: clientIdRef.current, siteId: siteScope || null, items: merged.map(i => ({ productId: i.productId, variantId: i.variantId, qty: i.qty, price: i.price, lineUpdatedAt: i.lineUpdatedAt })), removedKeys: [], discounts: appliedCodes.map(c => ({ code: c.code, type: c.type, amount: c.amount })), currency, baseVersion: snap?.data()?.version || 0 };
        authFetch('/api/cart/sync', { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(payload) }).catch(()=>{});
      } catch (e) { console.error('guest->auth merge failed', e); }
    })();
    return ()=> { cancelled = true; };
  }, [userId, items, appliedCodes, currency, emitEvent, siteScope]);

  // Real-time cart subscription & sync
  const lastServerVersionRef = useRef(0);
  const suppressEchoRef = useRef(false);

  useEffect(()=>{
    if(!userId) return;
    const ref = doc(db, 'users', userId, 'commerce', siteScope ? `cart__${siteScope}` : 'activeCart');
    const unsub = onSnapshot(ref, snap => {
      if(!snap.exists()) return;
      const data = snap.data();
      if(data.lastClientId === clientIdRef.current && suppressEchoRef.current) { suppressEchoRef.current = false; return; }
      if(typeof data.version === 'number' && data.version <= lastServerVersionRef.current) return;
      lastServerVersionRef.current = data.version || lastServerVersionRef.current;
      const serverItems = Array.isArray(data.items) ? data.items : [];
      setItems(prev => serverItems.map(si => {
        const existing = prev.find(p => p.productId === si.productId && p.variantId === si.variantId);
        return existing ? { ...existing, qty: si.qty, price: si.price, lineUpdatedAt: si.lineUpdatedAt || existing.lineUpdatedAt } : { id: uuid(), productId: si.productId, variantId: si.variantId, title: existing?.title || 'Item', image: existing?.image || '', price: si.price, qty: si.qty, lineUpdatedAt: si.lineUpdatedAt || Date.now(), meta: existing?.meta || {} };
      }));
  if(Array.isArray(data.discounts)) setAppliedCodes(data.discounts);
  if(Array.isArray(data.discounts)) setAppliedCodes(data.discounts);
  if(data.updatedAt) {/* potential future: compare timestamps */}
    });
    return ()=> unsub();
  }, [userId]);

  // Debounced cart sync with diff hash to skip redundant POSTs
  const lastSyncHashRef = useRef('');
  useEffect(()=>{
    if(!userId) return;
    const serialize = () => {
      // stable minimal representation for hashing
      const core = items.map(i => ({ p:i.productId, v:i.variantId||null, q:i.qty, pr:i.price })).sort((a,b)=> (a.p+a.v).localeCompare(b.p+b.v));
      const discs = appliedCodes.map(d=>`${d.code}:${d.amount}`).sort();
      return JSON.stringify({ core, discs, cur: currency, rem: Array.from(pendingRemovalsRef.current).sort(), site: siteScope||null });
    };
    const hash = (()=>{
      try { return btoa(unescape(encodeURIComponent(serialize()))).slice(-40); } catch { return serialize(); }
    })();
    if(hash === lastSyncHashRef.current) return; // no logical change
    const handle = setTimeout(()=>{
      const removalKeys = Array.from(pendingRemovalsRef.current);
      pendingRemovalsRef.current.clear();
      const payload = {
        userId,
        clientId: clientIdRef.current,
        siteId: siteScope || null,
        items: items.map(i => ({ productId: i.productId, variantId: i.variantId, qty: i.qty, price: i.price, lineUpdatedAt: i.lineUpdatedAt || Date.now() })),
        removedKeys: removalKeys,
        discounts: appliedCodes.map(c => ({ code: c.code, type: c.type, amount: c.amount })),
        currency,
        baseVersion: lastServerVersionRef.current
      };
      suppressEchoRef.current = true;
      authFetch('/api/cart/sync', { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(payload) })
        .then(r=>r.json())
        .then(data => { if(data?.ok && data.cart?.version) { lastServerVersionRef.current = data.cart.version; lastSyncHashRef.current = hash; emitEvent('cart_synced', { itemCount: items.length, version: data.cart.version, siteId: siteScope }); } })
        .catch(()=>{});
    }, 900); // slightly longer debounce
    return ()=> clearTimeout(handle);
  }, [items, appliedCodes, currency, userId, emitEvent, siteScope]);

  const value = {
    items, addItem, updateQty, removeItem, reAddLineItem, clearCart,
    subtotal, discountAmount, delivery, total, formatMoney,
  appliedCodes, applyCode, removeCode, loadingDiscounts,
    crossSellItems, beginCheckout, validateCart,
    currency, setCurrency, setSiteScope,
    pendingNotice, acknowledgeNotice: () => setPendingNotice(null),
  config: persistedConfig,
  lastValidation,
  highlightLines,
  liveMessage,
  allowedProviders,
  setSiteScope,
  sellerUserId,
  setSellerUserId,
  sellerConnected
  };

  return (
    <CartContext.Provider value={{ ...value, setSiteScope }}>
      {children}
      {paidOrder && <OrderThanks number={paidOrder} onClose={() => setPaidOrder(null)} />}
    </CartContext.Provider>
  );
}
