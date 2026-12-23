'use client';
import React from 'react';
import { ShoppingCartOutlined } from '@ant-design/icons';
import { useCart } from '@/contexts/CartContext';
import { items as itemCount } from '@/lib/cartWords';
import { wordsOn } from '@/lib/readable';
import './cart.css';

export default function NavCartButton({ onClick, config }) {
  const { items, subtotal, formatMoney } = useCart();
  const { accent = '#1677ff', radius = 6 } = config?.style || {};
  const { badgeMode = 'count', showBadge = true, iconSize = 20 } = config?.trigger || {};
  const inside = items.reduce((all, item) => all + item.qty, 0);
  const holds = inside ? `${itemCount(inside)}, ${formatMoney(subtotal)}` : 'Your cart is empty';
  return (
    <button type="button" className="site-cart-button" aria-label={`${config?.ariaLabel || 'Open cart'}. ${holds}`} title={holds} onClick={onClick} style={{ minWidth: 44, minHeight: 44, borderRadius: radius }}>
      <ShoppingCartOutlined style={{ fontSize: iconSize }} />
      {showBadge && inside > 0 && <span aria-hidden="true" className={badgeMode === 'dot' ? 'is-dot' : 'is-count'} style={{ background: accent, color: wordsOn(accent) }}>{badgeMode === 'dot' ? '' : inside}</span>}
    </button>
  );
}
