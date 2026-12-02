/**
 * Internal dependencies
 */
const { test, expect } = require( '../fixtures' );

const FORM_CLASS = 'voice-search-keyboard-form';
const PLACEHOLDER = 'Search this site';

const POST_CONTENT = `<!-- wp:search {"label":"Search","showLabel":false,"placeholder":"${ PLACEHOLDER }","buttonText":"Search","className":"${ FORM_CLASS }"} /-->`;

// Search forms in classic themes and plugins that are only matched by their
// class names, including one without a submit button.
const CLASSIC_POST_CONTENT = `<!-- wp:html -->
<form class="searchform custom-search" action="/" method="get"><input type="search" name="s" class="classic-searchform"></form>
<form class="plain-form" action="/" method="get"><input type="search" name="s" class="search-field"></form>
<form class="listing-search" action="/" method="get"><input type="text" name="s" class="listing-search-text"><input type="text" name="near"><button type="submit">Search</button></form>
<form class="live-search" role="search" action="#"><input type="search" name="phrase" class="live-search-input"><input type="text" name="phrase" class="live-search-autocomplete" disabled></form>
<!-- /wp:html -->`;

test.describe( 'Keyboard and feedback', () => {
	let postLink;
	let classicPostLink;

	test.beforeAll( async ( { requestUtils } ) => {
		const post = await requestUtils.createPost( {
			title: 'Voice Search Keyboard',
			content: POST_CONTENT,
			status: 'publish',
		} );

		postLink = post.link;

		const classicPost = await requestUtils.createPost( {
			title: 'Voice Search Classic Forms',
			content: CLASSIC_POST_CONTENT,
			status: 'publish',
		} );

		classicPostLink = classicPost.link;
	} );

	test.afterAll( async ( { requestUtils } ) => {
		await requestUtils.deleteAllPosts();
	} );

	test.beforeEach( async ( { page, speechRecognition } ) => {
		await speechRecognition.mock();

		// Count submit events, which `form.submit()` would skip.
		await page.addInitScript( () => {
			window.__voiceSearchSubmissions = 0;
			document.addEventListener(
				'submit',
				() => window.__voiceSearchSubmissions++,
				true
			);
		} );
	} );

	test( 'starts listening when pressing Enter on the button', async ( {
		page,
		speechRecognition,
	} ) => {
		await page.goto( postLink );

		const button = page.locator(
			`form.${ FORM_CLASS } .voice-search-button`
		);

		await button.focus();
		await page.keyboard.press( 'Enter' );

		await expect( button ).toHaveClass( /listening/ );
		expect( await speechRecognition.isListening() ).toBe( true );
		expect( page.url() ).toBe( postLink );
	} );

	test( 'submits the search when pressing Enter in the search field', async ( {
		page,
	} ) => {
		await page.goto( postLink );

		const input = page.locator( `form.${ FORM_CLASS } input[name="s"]` );

		await input.fill( 'typed query' );

		await Promise.all( [
			page.waitForURL( /[?&]s=typed\+query/ ),
			input.press( 'Enter' ),
		] );
	} );

	test( 'fires the submit event so that other scripts can handle it', async ( {
		page,
	} ) => {
		await page.goto( postLink );

		// Like an Ajax search plugin that shows results without reloading.
		await page.evaluate( () => {
			document.addEventListener( 'submit', ( event ) =>
				event.preventDefault()
			);
		} );

		const input = page.locator( `form.${ FORM_CLASS } input[name="s"]` );

		await input.fill( 'typed query' );
		await input.press( 'Enter' );

		await expect
			.poll( () =>
				page.evaluate( () => window.__voiceSearchSubmissions )
			)
			.toBe( 1 );
		expect( page.url() ).toBe( postLink );
	} );

	test( 'submits a form without a submit button when pressing Enter', async ( {
		page,
		speechRecognition,
	} ) => {
		await page.goto( classicPostLink );

		const input = page.locator( 'form.plain-form input[name="s"]' );

		await input.fill( 'plain query' );

		await Promise.all( [
			page.waitForURL( /[?&]s=plain\+query/ ),
			input.press( 'Enter' ),
		] );

		expect( await speechRecognition.isListening() ).toBe( false );
	} );

	test( 'exposes the listening state to assistive technology', async ( {
		page,
		speechRecognition,
	} ) => {
		await page.goto( postLink );

		const button = page.locator(
			`form.${ FORM_CLASS } .voice-search-button`
		);

		await expect( button ).toHaveAttribute( 'type', 'button' );
		await expect( button ).toHaveAttribute( 'aria-pressed', 'false' );

		await button.click();
		await expect( button ).toHaveAttribute( 'aria-pressed', 'true' );

		await speechRecognition.stopListening();
		await expect( button ).toHaveAttribute( 'aria-pressed', 'false' );
	} );

	test( 'explains when microphone access is not allowed', async ( {
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.denyPermission();
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );
		const input = form.locator( 'input[name="s"]' );

		await form.locator( '.voice-search-button' ).click();

		await expect( input ).toHaveAttribute(
			'placeholder',
			'Microphone access is not allowed'
		);
		await expect( form.getByRole( 'status' ) ).toHaveText(
			'Microphone access is not allowed'
		);

		// Typing brings back the original placeholder.
		await input.pressSequentially( 'a' );
		await input.fill( '' );

		await expect( input ).toHaveAttribute( 'placeholder', PLACEHOLDER );
		await expect( form.getByRole( 'status' ) ).toHaveText( '' );
	} );

	test( 'shows the error visibly when the search field is not empty', async ( {
		page,
		speechRecognition,
	} ) => {
		await speechRecognition.denyPermission();
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );
		const input = form.locator( 'input[name="s"]' );

		await input.fill( 'typed query' );
		await form.locator( '.voice-search-button' ).click();

		// The typed query is kept, which hides the placeholder, so the message
		// has to be shown elsewhere.
		await expect( input ).toHaveValue( 'typed query' );

		const status = form.getByRole( 'status' );
		await expect( status ).toHaveText( 'Microphone access is not allowed' );
		await expect( status ).toBeVisible();

		// Not just technically visible, like visually hidden text (1x1px).
		const box = await status.boundingBox();
		expect( box.width ).toBeGreaterThan( 20 );
		expect( box.height ).toBeGreaterThan( 8 );
	} );

	test( 'explains when the language is not supported', async ( {
		page,
		speechRecognition,
	} ) => {
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );
		const input = form.locator( 'input[name="s"]' );
		const button = form.locator( '.voice-search-button' );

		await button.click();
		await speechRecognition.fail( 'language-not-supported' );

		await expect( input ).toHaveAttribute(
			'placeholder',
			'Voice search is not available in this language'
		);

		// Trying again clears the message.
		await button.click();
		await expect( input ).toHaveAttribute(
			'placeholder',
			'Start Talking…'
		);
		await expect( form.getByRole( 'status' ) ).toHaveText( '' );
	} );

	test( 'does not show an error when nothing was said', async ( {
		page,
		speechRecognition,
	} ) => {
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );

		await form.locator( '.voice-search-button' ).click();
		await speechRecognition.fail( 'no-speech' );

		await expect( form.locator( 'input[name="s"]' ) ).toHaveAttribute(
			'placeholder',
			PLACEHOLDER
		);
		await expect( form.getByRole( 'status' ) ).toHaveText( '' );
	} );

	test( 'supports classic search forms with more than one class', async ( {
		page,
	} ) => {
		await page.goto( classicPostLink );

		await expect(
			page.locator( 'form.custom-search .voice-search-button' )
		).toHaveCount( 1 );
	} );

	test( 'supports any form with a WordPress search field', async ( {
		page,
	} ) => {
		// Like GeoDirectory's search form, which has none of the usual classes.
		await page.goto( classicPostLink );

		const form = page.locator( 'form.listing-search' );

		await expect( form.locator( '.voice-search-button' ) ).toHaveCount( 1 );
		await expect( form.locator( 'input[name="s"]' ) ).toHaveClass(
			/voice-search-input/
		);
	} );

	test( 'supports search fields with a different name', async ( {
		page,
	} ) => {
		// Like Ajax Search Lite, whose field is called "phrase".
		await page.goto( classicPostLink );

		const form = page.locator( 'form.live-search' );

		await expect( form.locator( '.voice-search-button' ) ).toHaveCount( 1 );
		await expect( form.locator( '.live-search-input' ) ).toHaveClass(
			/voice-search-input/
		);
	} );

	test( 'notifies other scripts about the transcript', async ( {
		page,
		speechRecognition,
	} ) => {
		await page.goto( classicPostLink );

		// Like a live search plugin that searches as you type.
		await page.evaluate( () => {
			window.__liveSearchQueries = [];
			document
				.querySelector( '.live-search-input' )
				.addEventListener( 'input', ( event ) =>
					window.__liveSearchQueries.push( event.target.value )
				);
		} );

		await page.locator( 'form.live-search .voice-search-button' ).click();
		await speechRecognition.say( 'hello world' );

		await expect
			.poll( () => page.evaluate( () => window.__liveSearchQueries ) )
			.toEqual( [ 'Hello world' ] );
	} );

	test( 'does not add a button to the admin bar search form', async ( {
		page,
	} ) => {
		await page.goto( classicPostLink );

		await expect( page.locator( '#adminbarsearch' ) ).toHaveCount( 1 );
		await expect(
			page.locator( '#adminbarsearch .voice-search-button' )
		).toHaveCount( 0 );
	} );

	test( 'supports forms that are only recognizable by their search field', async ( {
		page,
	} ) => {
		await page.goto( classicPostLink );

		await expect(
			page.locator( 'form.plain-form .voice-search-button' )
		).toHaveCount( 1 );
	} );
} );
