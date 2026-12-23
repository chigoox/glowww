// Answers the way Boox's database does over the web: whole collections by one matching field.
const saved = (value) => {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  // A copied date isn't an "instanceof" Date here.
  if (typeof value.toISOString === 'function') return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: value.length ? { values: value.map(saved) } : {} };
  return { mapValue: { fields: fieldsOf(value) } };
};
const fieldsOf = (record) => Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined).map(([name, value]) => [name, saved(value)]));

// `records` are { Owners: { id: record }, Services: { id: record } }.
function createFakeBoox(records) {
  const boox = {
    asked: [],
    down: false,
    pictures: {}, // what each address outside the database answers with
    async fetch(address, { body } = {}) {
      if (!body) {
        boox.asked.push({ address: String(address) });
        return boox.pictures[address]?.() || new Response('', { status: 404 });
      }
      const { from: [{ collectionId }], where: { fieldFilter }, limit, select } = JSON.parse(body).structuredQuery;
      boox.asked.push({ address: String(address), collection: collectionId });
      if (boox.down) throw new TypeError('fetch failed');
      const wanted = Object.values(fieldFilter.value)[0];
      const found = Object.entries(records[collectionId] || {}).filter(([, record]) => record[fieldFilter.field.fieldPath] === wanted).slice(0, limit);
      const kept = (record) => (select ? Object.fromEntries(select.fields.filter(({ fieldPath }) => fieldPath in record).map(({ fieldPath }) => [fieldPath, record[fieldPath]])) : record);
      const readTime = '2026-12-23T00:00:00Z';
      return Response.json(found.length
        ? found.map(([id, record]) => ({ document: { name: `projects/boox/databases/(default)/documents/${collectionId}/${id}`, fields: fieldsOf(kept(record)) }, readTime }))
        : [{ readTime }]);
    }
  };
  return boox;
}

const PHOTOS = 'https://firebasestorage.googleapis.com/v0/b/queen-294db.firebasestorage.app/o/';
const FADE_HOUSE = {
  Owners: {
    owner1: {
      userName: 'fadehouse', email: 'private@example.com',
      siteInfo: {
        name: 'Fade House', heading: 'Sharp cuts', portfolio: [{ name: 'Fades', images: [`${PHOTOS}one.jpg`, `${PHOTOS}two.jpg`] }], colors: { background: '#101010', accent: '#c9a04a' }, categories: [{ name: 'Cuts' }, { name: 'Beards' }],
        business: { phone: '555 0100', address: '12 High St', instagram: '@fadehouse', tiktok: '', hours: { mon: { open: '09:00', close: '17:00' } }, mapUrl: '' }
      }
    },
    owner2: { userName: 'other', siteInfo: { name: 'Other' } }
  },
  Services: {
    SRV_1: { owner: 'owner1', name: 'Hot towel shave', description: '<p>Razor &amp; hot towel</p>', metadata: { price: '30', time: '30', category: 'beards' }, created: new Date('2026-01-01') },
    SRV_2: { owner: 'owner1', name: 'Skin fade', description: 'null', metadata: { price: '45.50', time: '45', category: 'Cuts' }, created: new Date('2026-01-02') },
    SRV_3: { owner: 'owner1', name: 'Eyebrows', description: '', metadata: { price: '10', time: '10', category: 'Addon' }, created: new Date('2026-01-03') },
    SRV_4: { owner: 'owner1', name: 'Kids cut', description: '', metadata: { price: 25, time: 90, category: 'Cuts' }, created: new Date('2026-01-04') },
    SRV_5: { owner: 'owner1', name: 'Old cut', active: false, metadata: { price: '1', time: '1', category: 'Cuts' }, created: new Date('2026-01-05') },
    SRV_6: { owner: 'owner2', name: 'Not theirs', metadata: { price: '1', time: '1', category: '' }, created: new Date('2026-01-06') }
  }
};

module.exports = { createFakeBoox, FADE_HOUSE, PHOTOS };
