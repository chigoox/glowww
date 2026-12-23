'use client';
import React from 'react';
import { useCart } from '@/contexts/CartContext';
import { items as itemCount } from '@/lib/cartWords';
import { wordsOn } from '@/lib/readable';
import './cart.css';

// On a phone, a way into the cart that stays in reach of a thumb.
export default function CartStickyBar({ accent = '#171717', onOpen }) {
  const { subtotal, items, formatMoney } = useCart();
  if (!items.length) return null;
  return (
    <div className="site-cart-bar">
      <span>{itemCount(items.reduce((all, item) => all + item.qty, 0))}, {formatMoney(subtotal)}</span>
      <button type="button" style={{ background: accent, color: wordsOn(accent) }} onClick={onOpen}>View cart</button>
    </div>
  );
}
