import { blockName, blockWords } from '@/lib/blockWords';

const block = (name, props = {}, custom = {}) => ({ name, displayName: name, props, custom });

test('blocks go by names an owner would use, and their own name when they have one', () => {
  expect([block('Root'), block('FormInputDropArea'), block('FormInput'), block('ShopFlexBox'), block('NavBar'), block('Video')].map(blockName))
    .toEqual(['Page', 'Questions', 'Question', 'Products', 'Menu', 'Video']);
  expect(blockName(block('Box', {}, { displayName: 'Opening hours' }))).toBe('Opening hours');
  expect(blockName({ name: 'Unknown', displayName: 'Fancy thing', props: {} })).toBe('Fancy thing');
});

test('a block shows its first words, without any markup', () => {
  expect(blockWords(block('Text', { text: '  Skin fade\n and hot towel ' }))).toBe('Skin fade and hot towel');
  expect(blockWords(block('Paragraph', { content: '<p>Open <b>late</b>.</p>' }))).toBe('Open late.');
  expect(blockWords(block('FormInput', { labelText: 'Which cut?' }))).toBe('Which cut?');
  expect(blockWords(block('Form', { formTitle: 'Send us a message' }))).toBe('Send us a message');
  expect(blockWords(block('Box', { text: undefined }))).toBe('');
});
