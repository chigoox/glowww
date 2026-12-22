'use client';
import { useEffect, useState } from 'react';
import { message } from 'antd';
import { productToEdit } from '../../AdminUtil';
import ProductForm from '../Support/ProductForm';
import ProductsListAdmin from '../Support/ProductsListAdmin';

export const AdminProduct = ({ SITEINFO, productId, adding = false }) => {
  // null when closed, {} for a new product, or the product being edited.
  const [open, setOpen] = useState(adding ? {} : null);

  const edit = async (product) => {
    try {
      setOpen(await productToEdit(product));
    } catch (error) {
      console.error(error);
      message.error('That product could not be opened. Try again.');
    }
  };

  // The list opens this product once it has loaded.
  useEffect(() => {
    if (!productId) return;
    try { localStorage.setItem('admin.product.openId', productId); } catch { /* storage can be switched off */ }
  }, [productId]);

  return (
    <>
      {open && <ProductForm product={open.id ? open : undefined} siteInfo={SITEINFO} onClose={() => setOpen(null)} />}
      <ProductsListAdmin onOpen={edit} onAdd={() => setOpen({})} />
    </>
  );
};
