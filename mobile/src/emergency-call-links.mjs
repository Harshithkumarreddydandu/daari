/**
 * Build a cross-platform SMS composer URL targeting all saved valid trusted contacts.
 * @param {{phone?:unknown}[]} contacts
 * @param {string} body
 * @param {string} platform
 */
export function multiContactSmsUrl(contacts, body, platform = 'android') {
  const recipients = [...new Set(
    (Array.isArray(contacts) ? contacts : [])
      .map((c) => (typeof c?.phone === 'string' ? c.phone.trim() : ''))
      .filter((phone) => /^\+\d{7,15}$/.test(phone)),
  )];
  if (!recipients.length) return '';
  const encoded = encodeURIComponent(String(body || ''));
  if (platform === 'ios') {
    return recipients.length === 1
      ? `sms:${recipients[0]}&body=${encoded}`
      : `sms:/open?addresses=${encodeURIComponent(recipients.join(','))}&body=${encoded}`;
  }
  return `smsto:${recipients.join(',')}?body=${encoded}`;
}
