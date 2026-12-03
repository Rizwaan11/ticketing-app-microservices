module.exports = {
  webpack: (config) => {
    config.watchOptions.poll = 300;
    return config;
  },
  env: {
    // Stripe publishable key, provided to the container by the client deployment
    NEXT_PUBLIC_STRIPE_KEY: process.env.STRIPE_PUBLISHABLE_KEY,
  },
};
