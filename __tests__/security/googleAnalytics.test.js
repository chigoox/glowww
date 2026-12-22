// Visitor numbers for the whole platform, once Google Analytics is set up.
jest.mock('@google-analytics/data', () => ({
  BetaAnalyticsDataClient: class {
    async runReport({ property }) {
      const row = (site, views) => ({
        dimensionValues: [{ value: site }, { value: 'ann' }, { value: 'Fade Room' }],
        metricValues: [{ value: views }, { value: '3' }, { value: '4' }]
      });
      return property === 'properties/77' ? [{ rows: [row('s1', '12'), row('(not set)', '99')] }] : [{ rows: [] }];
    }
  }
}));

const load = (settings) => {
  let library;
  jest.isolateModules(() => {
    Object.assign(process.env, settings);
    library = require('@/lib/googleAnalytics');
  });
  return library;
};
const READY = { GA_ENABLED: 'true', GA_PROPERTY_ID: '77', GA_SA_CLIENT_EMAIL: 'ga@test', GA_SA_PRIVATE_KEY: 'k' };

beforeEach(() => { for (const level of ['log', 'warn', 'error']) jest.spyOn(console, level).mockImplementation(() => {}); });
afterEach(() => { jest.restoreAllMocks(); for (const name of Object.keys(READY)) delete process.env[name]; });

it('adds up the views of every site', async () => {
  const { getPlatformAnalyticsBySite } = load(READY);
  expect(await getPlatformAnalyticsBySite(new Date(0), new Date())).toMatchObject({
    success: true, totalPageViews: 12, siteBreakdown: [{ siteId: 's1', pageViews: 12 }]
  });
});

it('says so when no property is chosen', async () => {
  const { getPlatformAnalyticsBySite } = load({ ...READY, GA_PROPERTY_ID: '' });
  await expect(getPlatformAnalyticsBySite(new Date(0), new Date())).rejects.toThrow('not configured');
});
