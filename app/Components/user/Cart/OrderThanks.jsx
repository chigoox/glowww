'use client';
import { Button, Modal } from 'antd';

// Greets a shopper back from the payment page. A bank payment can still be on
// its way by now, so this doesn't say the money has arrived.
export default function OrderThanks({ number, onClose }) {
  return (
    <Modal open centered title="Thank you for your order" onCancel={onClose} footer={<Button type="primary" onClick={onClose}>Keep shopping</Button>}>
      <p>Your order number is <strong>{number}</strong>. We'll email your receipt as soon as the payment clears.</p>
    </Modal>
  );
}
