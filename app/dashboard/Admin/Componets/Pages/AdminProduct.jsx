'use client';
import { useEffect, useState } from 'react';
import ProductForm from '../Support/ProductForm';
import ProductsListAdmin from '../Support/ProductsListAdmin';

export const AdminProduct = ({ SITEINFO, productId, adding = false }) => {
  // null when closed, {} for a new product, or the product being edited.
  const [open, setOpen] = useState(adding ? {} : null);

  // The list opens this product once it has loaded.
  useEffect(() => {
    if (!productId) return;
    try { localStorage.setItem('admin.product.openId', productId); } catch { /* storage can be switched off */ }
  }, [productId]);

  return (
    <>
      {open && <ProductForm product={open.id ? open : undefined} siteInfo={SITEINFO} onClose={() => setOpen(null)} />}
      <ProductsListAdmin onOpen={setOpen} onAdd={() => setOpen({})} />
    </>
  );
};
