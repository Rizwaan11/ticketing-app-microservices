module.exports = {
  webpack: (config) => {
    config.watchOptions.poll = 300;
    return config;
  },
  env: {
    NEXT_PUBLIC_STRIPE_KEY:
      process.env.STRIPE_PUBLISHABLE_KEY ||
      'pk_test_51TtNb9LK7g7igid7PV2Dt9C8njcPKYdu7NKZ0NCVcoEYBCoJOYyImLRJnH64QbAYldRLT9BESXWePit2jdcp5Lhw00sczAlQtb',
  },
};
