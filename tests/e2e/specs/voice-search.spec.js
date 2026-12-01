/**
 * Internal dependencies
 */
const { test, expect } = require( '../fixtures' );

const FORM_CLASS = 'voice-search-test-form';
const PLACEHOLDER = 'Search this site';

const LANDMARK_CLASS = 'voice-search-test-landmark';

const POST_CONTENT = `<!-- wp:search {"label":"Search","showLabel":false,"placeholder":"${ PLACEHOLDER }","buttonText":"Search","className":"${ FORM_CLASS }"} /-->`;

// Since WordPress 7.2, the Search block can render a `<search>` landmark
// that wraps a plain `<form>` without `role="search"`. Older versions ignore
// the attribute and render the classic `<form role="search">` markup.
const LANDMARK_POST_CONTENT = `<!-- wp:search {"label":"Search","showLabel":false,"placeholder":"${ PLACEHOLDER }","buttonText":"Search","className":"${ LANDMARK_CLASS }","tagName":"search"} /-->`;

test.describe( 'Voice Search', () => {
	let postLink;
	let landmarkPostLink;

	test.beforeAll( async ( { requestUtils } ) => {
		const post = await requestUtils.createPost( {
			title: 'Voice Search',
			content: POST_CONTENT,
			status: 'publish',
		} );

		postLink = post.link;

		const landmarkPost = await requestUtils.createPost( {
			title: 'Voice Search Landmark',
			content: LANDMARK_POST_CONTENT,
			status: 'publish',
		} );

		landmarkPostLink = landmarkPost.link;
	} );

	test.afterAll( async ( { requestUtils } ) => {
		await requestUtils.deleteAllPosts();
	} );

	test( 'adds a microphone button to the search form', async ( {
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.mock();
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );

		await expect( form ).toHaveClass( /voice-search-wrapper/ );
		await expect( form.locator( 'input[name="s"]' ) ).toHaveClass(
			/voice-search-input/
		);
		await expect( form.locator( '.voice-search-button' ) ).toBeVisible();
		await expect(
			form.locator( '.voice-search-screen-reader-text' )
		).toHaveText( 'Speech Input' );
	} );

	test( 'supports the search block with a search landmark', async ( {
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.mock();
		await page.goto( landmarkPostLink );

		const block = page.locator( `.${ LANDMARK_CLASS }` );

		await expect( block.locator( '.voice-search-button' ) ).toHaveCount(
			1
		);
		await expect( block.locator( 'input[name="s"]' ) ).toHaveClass(
			/voice-search-input/
		);
		await expect( block.locator( '.voice-search-button' ) ).toBeVisible();

		await block.locator( '.voice-search-button' ).click();
		await speechRecognition.say( 'hello world' );

		await expect( block.locator( 'input[name="s"]' ) ).toHaveValue(
			'Hello world'
		);
	} );

	test( 'does nothing without support for the Web Speech API', async ( {
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.disable();
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );

		await expect( form ).toBeVisible();
		await expect( form ).not.toHaveClass( /voice-search-wrapper/ );
		await expect( page.locator( '.voice-search-button' ) ).toHaveCount( 0 );
	} );

	test( 'starts listening when clicking the microphone button', async ( {
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.mock();
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );
		const input = form.locator( 'input[name="s"]' );

		await expect( input ).toHaveAttribute( 'placeholder', PLACEHOLDER );

		await form.locator( '.voice-search-button' ).click();

		await expect( form.locator( '.voice-search-button' ) ).toHaveClass(
			/listening/
		);
		await expect( input ).toHaveAttribute(
			'placeholder',
			'Start Talking…'
		);
		expect( await speechRecognition.isListening() ).toBe( true );
	} );

	test( 'supports the unprefixed Speech Recognition API', async ( {
		page,
		speechRecognition,
	} ) => {
		// The plugin must not rely on the `webkit` prefix being present.
		await speechRecognition.mock( { prefixed: false } );
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );
		const input = form.locator( 'input[name="s"]' );

		await form.locator( '.voice-search-button' ).click();
		expect( await speechRecognition.isListening() ).toBe( true );

		await speechRecognition.say( 'hello firefox' );

		await expect( input ).toHaveValue( 'Hello firefox' );
	} );

	test( 'fills the search field with the capitalized transcript', async ( {
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.mock();
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );
		const input = form.locator( 'input[name="s"]' );

		await form.locator( '.voice-search-button' ).click();
		await speechRecognition.say( 'hello world' );

		await expect( input ).toHaveValue( 'Hello world' );
	} );

	test( 'clears the search field when starting to listen', async ( {
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.mock();
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );
		const input = form.locator( 'input[name="s"]' );

		await input.fill( 'typed query' );
		await form.locator( '.voice-search-button' ).click();

		await expect( input ).toHaveValue( '' );

		await speechRecognition.say( 'good morning' );

		await expect( input ).toHaveValue( 'Good morning' );
	} );

	test( 'submits the search form after the user stops talking', async ( {
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.mock();
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );

		await form.locator( '.voice-search-button' ).click();
		await speechRecognition.say( 'hello world' );

		// The plugin gives up listening after a few seconds of silence and
		// then submits the search form automatically.
		await page.waitForURL( /[?&]s=Hello\+world/, { timeout: 30_000 } );
	} );

	test.describe( 'without a recognized query', () => {
		// The form is submitted 100ms after recognition ends, so give it
		// plenty of time to (incorrectly) do so before checking.
		const SUBMIT_GRACE_PERIOD = 1000;

		test.beforeEach( async ( { page } ) => {
			await page.addInitScript( () => {
				window.__voiceSearchSubmissions = 0;
				document.addEventListener(
					'submit',
					() => window.__voiceSearchSubmissions++,
					true
				);
			} );
		} );

		async function expectNoSearch( page, url ) {
			await page.waitForTimeout( SUBMIT_GRACE_PERIOD );

			expect( page.url() ).toBe( url );
			expect(
				await page.evaluate( () => window.__voiceSearchSubmissions )
			).toBe( 0 );
		}

		test( 'does not search when microphone access is denied', async ( {
			page,
			speechRecognition,
		} ) => {
			await speechRecognition.mock();
			await speechRecognition.denyPermission();
			await page.goto( postLink );

			const form = page.locator( `form.${ FORM_CLASS }` );
			const input = form.locator( 'input[name="s"]' );
			const button = form.locator( '.voice-search-button' );

			await input.fill( 'typed query' );
			await button.click();

			await expect( button ).not.toHaveClass( /listening/ );
			await expect( input ).toHaveValue( 'typed query' );
			await expect( input ).toHaveAttribute(
				'placeholder',
				'Microphone access is not allowed'
			);
			await expectNoSearch( page, postLink );
		} );

		test( 'does not search when nothing was said', async ( {
			page,
			speechRecognition,
		} ) => {
			await speechRecognition.mock();
			await page.goto( postLink );

			const form = page.locator( `form.${ FORM_CLASS }` );
			const input = form.locator( 'input[name="s"]' );
			const button = form.locator( '.voice-search-button' );

			await input.fill( 'typed query' );
			await button.click();
			await expect( input ).toHaveValue( '' );

			await speechRecognition.stopListening();

			await expect( button ).not.toHaveClass( /listening/ );
			await expect( input ).toHaveValue( 'typed query' );
			await expectNoSearch( page, postLink );
		} );

		test( 'does not search after a recognition error', async ( {
			page,
			speechRecognition,
		} ) => {
			await speechRecognition.mock();
			await page.goto( postLink );

			const form = page.locator( `form.${ FORM_CLASS }` );
			const input = form.locator( 'input[name="s"]' );
			const button = form.locator( '.voice-search-button' );

			await button.click();
			await speechRecognition.say( 'hello world' );
			await speechRecognition.fail( 'network' );

			await expect( button ).not.toHaveClass( /listening/ );
			// Keep what was recognized so far, but let the visitor submit it.
			await expect( input ).toHaveValue( 'Hello world' );
			await expectNoSearch( page, postLink );
		} );

		test( 'handles clicks between an error and the end of the session', async ( {
			page,
			speechRecognition,
		} ) => {
			const pageErrors = [];
			page.on( 'pageerror', ( error ) => pageErrors.push( error ) );

			await speechRecognition.mock();
			await page.goto( postLink );

			const form = page.locator( `form.${ FORM_CLASS }` );
			const button = form.locator( '.voice-search-button' );

			await button.click();
			await speechRecognition.fail( 'network', { end: false } );
			await expect( button ).not.toHaveClass( /listening/ );

			// The session is still active until `end` fires, so this must
			// stop it instead of trying to start a new one.
			await button.click();

			expect( await speechRecognition.isListening() ).toBe( false );
			expect( pageErrors ).toEqual( [] );

			// Afterwards, a new session can be started as usual.
			await button.click();
			await expect( button ).toHaveClass( /listening/ );
			expect( await speechRecognition.isListening() ).toBe( true );
		} );
	} );
} );
