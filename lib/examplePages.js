// Made-up details that fill the page on our home page, so it looks like a real
// one before its owner has typed anything. Never saved to anybody's site.
import { tradeOf } from './pageLooks.js';

const EXAMPLES = {
  barber: { name: 'Fade Room', intro: 'Cuts, fades and hot shaves. Book a chair or walk in.', services: [['Haircut', 35, 30], ['Skin fade', 45, 45], ['Beard trim', 20, 20], ['Hot towel shave', 40, 40]] },
  hair: { name: 'Studio Nine', intro: 'Color, cuts and silk presses, one client at a time.', services: [['Cut and finish', 75, 60], ['Color', 140, 120], ['Silk press', 90, 90], ['Blow-dry', 45, 45]] },
  nails: { name: 'Lacquer Lane', intro: 'Gel, full sets and nail art by appointment.', services: [['Gel manicure', 45, 60], ['Full set', 70, 90], ['Infill', 50, 60], ['Pedicure', 55, 60]] },
  lashes: { name: 'Soft Focus', intro: 'Lashes and brows that still look like you.', services: [['Classic lashes', 110, 120], ['Volume lashes', 150, 150], ['Lash lift', 80, 60], ['Brow shape', 30, 20]] },
  trainer: { name: 'Iron Yard', intro: 'Strength coaching for people with busy weeks.', services: [['One-to-one session', 70, 60], ['Small group', 25, 60], ['Block of 10', 600, 60]] },
  tattoo: { name: 'Black Anchor', intro: 'Custom work and cover-ups, by appointment only.', services: [['Small piece', 150, 60], ['Half day', 450, 240], ['Full day', 800, 420], ['Cover-up', 300, 120]] },
  massage: { name: 'Still Point', intro: 'Deep tissue and sports massage in a quiet room.', services: [['Swedish massage', 85, 60], ['Deep tissue', 100, 60], ['Sports massage', 95, 60], ['Prenatal massage', 90, 60]] },
  other: { name: 'Corner House', intro: 'Good work, done properly, by appointment.', services: [['First visit', 40, 30], ['Standard session', 80, 60], ['Long session', 120, 90]] }
};

export function exampleFor(id) {
  const trade = tradeOf(id).id;
  const { services, ...words } = EXAMPLES[trade];
  return {
    ...words, trade,
    services: services.map(([name, price, minutes]) => ({ name, price: `$${price}`, minutes: String(minutes), note: '' })),
    bookingLink: 'https://example.com/book', phone: '(555) 010-0199', address: '12 Mill Road',
    hours: [{ days: 'Tue to Fri', times: '9am to 7pm' }, { days: 'Saturday', times: '8am to 4pm' }]
  };
}
