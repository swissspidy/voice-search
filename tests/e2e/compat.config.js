/**
 * Playwright configuration for the compatibility tests.
 *
 * Use `npm run test:compat`, which starts a fresh site for each target.
 */
const { defineConfig, devices } = require( '@playwright/test' );

const baseConfig = require( './playwright.config' );

module.exports = defineConfig( {
	...baseConfig,
	testDir: './compat',
	webServer: {
		...baseConfig.webServer,
		// Each target gets a fresh site, started by bin/compat.js.
		reuseExistingServer: true,
	},
	projects: [
		{
			name: 'chromium',
			use: {
				...devices[ 'Desktop Chrome' ],
				...( process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH && {
					launchOptions: {
						executablePath:
							process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
					},
				} ),
			},
		},
	],
} );
