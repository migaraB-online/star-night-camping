import { defineRailway, github, project, service } from 'railway/iac';

// The servers of staging and production. After changing this file, run `railway config plan` to see
// what would change and `railway config apply` to do it. Merging alone does not apply it. It works on
// the environment you chose last, so check that first with `railway status`.
const repo = github('migaraB-online/star-night-camping', { branch: 'main' });
// Close to Sri Lanka. The Neon database must be in Singapore too, or every page gets slow.
const region = { 'asia-southeast1-eqsg3a': 1 };
const sharedFiles = [
  'shared/**',
  'package.json',
  'package-lock.json',
  'tsconfig.base.json',
  '.nvmrc',
];

export default defineRailway((ctx) => {
  const production = ctx.isEnvironment('production');
  if (!production && !ctx.isEnvironment('staging')) {
    throw new Error('Choose one first: `railway environment staging` or `production`.');
  }
  // Staging follows main. Production only changes with a release, see .github/workflows/release.yml.
  const source = production ? {} : { source: repo };

  // Has no public address. Visitors reach it through the website.
  const api = service('api', {
    ...source,
    build: {
      buildCommand: 'npm run build:shared && npm run build -w backend',
      watchPatterns: ['backend/**', ...sharedFiles],
    },
    preDeploy: 'npm run db:deploy',
    // Not through npm, so the server is told to stop and can finish its open requests first.
    start: 'exec node backend/dist/server.js',
    healthcheck: '/api/v1/health',
    replicas: region,
    env: {
      NODE_ENV: 'production',
      PORT: '8080',
      RAILWAY_DEPLOYMENT_DRAINING_SECONDS: '12',
      WEB_ORIGINS: 'https://${{web.RAILWAY_PUBLIC_DOMAIN}}',
    },
  });

  const web = service('web', {
    ...source,
    build: {
      buildCommand: 'npm run build:shared && npm run build -w frontend',
      watchPatterns: ['frontend/**', ...sharedFiles],
    },
    start: 'exec node node_modules/next/dist/bin/next start frontend',
    healthcheck: '/',
    replicas: region,
    env: {
      PORT: '8080',
      NEXT_PUBLIC_API_URL: 'https://${{RAILWAY_PUBLIC_DOMAIN}}',
      API_INTERNAL_URL: 'http://${{api.RAILWAY_PRIVATE_DOMAIN}}:${{api.PORT}}',
      RAILWAY_DEPLOYMENT_DRAINING_SECONDS: '12',
      HIDE_FROM_SEARCH: production ? 'false' : 'true',
    },
  });

  return project('star-night-camping', {
    // These are typed into Railway and never kept here. Add every new one to this list, or the next
    // `railway config apply` can remove it.
    variables: {
      ignore: [
        'api/DATABASE_URL',
        'api/DIRECT_URL',
        'api/CLOUDINARY_URL',
        'api/RESEND_API_KEY',
        'api/EMAIL_FROM',
        'api/ALERT_EMAIL',
      ],
    },
    resources: [api, web],
  });
});
