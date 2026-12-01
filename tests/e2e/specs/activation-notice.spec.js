/**
 * Internal dependencies
 */
const { test, expect } = require( '../fixtures' );

const PLUGIN = 'voice-search';

test.describe( 'Activation notice', () => {
	test.beforeEach( async ( { requestUtils } ) => {
		// Re-activate the plugin so that the activation hook runs again.
		await requestUtils.deactivatePlugin( PLUGIN );
		await requestUtils.activatePlugin( PLUGIN );
	} );

	test.afterAll( async ( { requestUtils } ) => {
		await requestUtils.activatePlugin( PLUGIN );
	} );

	test( 'confirms that the browser supports speech recognition', async ( {
		admin,
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.mock();
		await admin.visitAdminPage( '/' );

		const notice = page.locator( '#voice-search-activation-notice' );

		await expect( notice ).toBeVisible();
		await expect( notice ).toHaveClass( /notice-success/ );
		await expect( notice ).toContainText(
			'Visitors can now search your site with their voice'
		);
		await expect( notice ).not.toContainText( 'does not support' );
	} );

	test( 'warns when the browser does not support speech recognition', async ( {
		admin,
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.disable();
		await admin.visitAdminPage( '/' );

		const notice = page.locator( '#voice-search-activation-notice' );

		await expect( notice ).toBeVisible();
		await expect( notice ).toHaveClass( /notice-warning/ );
		await expect( notice ).toContainText(
			'your current browser does not support speech recognition'
		);
	} );

	test( 'only shows the notice once', async ( { admin, page } ) => {
		await admin.visitAdminPage( '/' );
		await expect(
			page.locator( '#voice-search-activation-notice' )
		).toBeVisible();

		await admin.visitAdminPage( '/' );
		await expect(
			page.locator( '#voice-search-activation-notice' )
		).toHaveCount( 0 );
	} );
} );
