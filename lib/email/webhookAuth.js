// Webhook signature verification utilities
import crypto from 'crypto';

// Compares secrets without giving away, through timing, how much was right.
export function sameSecret(given, expected) {
  const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();
  return Boolean(given && expected) && crypto.timingSafeEqual(digest(given), digest(expected));
}

// Postmark sends the secret itself, not a signature over the body.
export const verifyPostmarkSignature = (body, signature, secret) => sameSecret(signature, secret);

/**
 * Verify inbound email webhook signature (HMAC-SHA256)
 * @param {string} body - Raw request body
 * @param {string} signature - Signature header (format: "sha256=...")
 * @param {string} secret - Webhook secret
 * @returns {boolean}
 */
export function verifyInboundSignature(body, signature, secret) {
  if (!secret || !signature) return false;
  
  try {
    const expectedSignature = 'sha256=' + crypto
      .createHmac('sha256', secret)
      .update(body, 'utf8')
      .digest('hex');
    
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'utf8'),
      Buffer.from(expectedSignature, 'utf8')
    );
  } catch (error) {
    console.error('Inbound signature verification error:', error);
    return false;
  }
}

/**
 * Generate HMAC-SHA256 signature for outgoing webhooks
 * @param {string} body - Request body to sign
 * @param {string} secret - Secret key
 * @returns {string} - Signature in format "sha256=..."
 */
export function generateSignature(body, secret) {
  return 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(body, 'utf8')
    .digest('hex');
}
