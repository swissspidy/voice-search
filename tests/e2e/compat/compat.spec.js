/**
 * Compatibility tests against popular themes and plugins.
 *
 * Each run tests a single target from `targets.json`, selected via the
 * `COMPAT_TARGET` environment variable, in a fresh site where only that
 * theme or plugin is installed. Use `npm run test:compat` to run them.
 */

/**
 * External dependencies
 */
const path = require( 'node:path' );

/**
 * Internal dependencies
 */
const { test, expect } = require( '../fixtures' );
const targets = require( './targets.json' );

const target = targets.find(
	( { slug } ) => slug === process.env.COMPAT_TARGET
);

// Allow for sub-pixel rounding.
const TOLERANCE = 2;

/**
 * Activates a theme.
 *
 * Like `requestUtils.activateTheme()`, but also accepts the `&#038;` entity
 * that WordPress uses in the activation links in some versions.
 *
 * @param {import('@wordpress/e2e-test-utils-playwright').RequestUtils} requestUtils Request utils.
 * @param {string}                                                      slug         Theme slug.
 */
async function activateTheme( requestUtils, slug ) {
	// Unlike REST requests, plain requests need the login cookies first.
	await requestUtils.login();

	const themesUrl = new URL( 'wp-admin/themes.php', requestUtils.baseURL )
		.href;
	const html = await ( await requestUtils.request.get( themesUrl ) ).text();
	const amp = '(?:&amp;|&#038;|&)';
	const match = html.match(
		new RegExp(
			`action=activate${ amp }stylesheet=${ slug }${ amp }_wpnonce=([a-z0-9]+)`
		)
	);

	if ( ! match ) {
		if ( html.includes( `data-slug="${ slug }"` ) ) {
			// Already active.
			return;
		}

		throw new Error(
			`The theme "${ slug }" is not installed (got "${
				html.match( /<title>([^<]*)/ )?.[ 1 ]
			}")`
		);
	}

	const response = await requestUtils.request.get(
		`${ themesUrl }?action=activate&stylesheet=${ slug }&_wpnonce=${ match[ 1 ] }`
	);
	await response.dispose();
}

test.describe( `Compatibility: ${ target?.name ?? 'unknown target' }`, () => {
	let url;

	test.beforeAll( async ( { requestUtils } ) => {
		if ( ! target ) {
			throw new Error(
				`Unknown COMPAT_TARGET "${ process.env.COMPAT_TARGET }". Use npm run test:compat.`
			);
		}

		if ( target.type === 'theme' ) {
			await activateTheme( requestUtils, target.slug );
		}

		const page = await requestUtils.createPage( {
			title: `Voice Search compatibility: ${ target.name }`,
			content: target.content,
			status: 'publish',
		} );
		url = page.link;
	} );

	test.afterAll( async ( { requestUtils } ) => {
		await requestUtils.deleteAllPages();
	} );

	test( 'adds a working microphone button to the search form', async ( {
		page,
		speechRecognition,
	}, testInfo ) => {
		await speechRecognition.mock();

		// Count submit events across page loads, and input events on the field.
		await page.addInitScript( () => {
			document.addEventListener(
				'submit',
				() => {
					const count = Number(
						window.sessionStorage.getItem( 'vsSubmits' ) || 0
					);
					window.sessionStorage.setItem( 'vsSubmits', count + 1 );
				},
				true
			);
			window.__vsInputEvents = 0;
			document.addEventListener(
				'input',
				( event ) => {
					if ( event.target.matches?.( '.voice-search-input' ) ) {
						window.__vsInputEvents++;
					}
				},
				true
			);
		} );

		await page.setViewportSize( { width: 1280, height: 900 } );
		await page.goto( url );

		const form = page.locator( target.form ).first();
		const input = form.locator( '.voice-search-input' );
		const button = form.locator( '.voice-search-button' );

		await test.step( 'finds the search form', async () => {
			await expect( form ).toBeVisible();
			await form.scrollIntoViewIfNeeded();
		} );

		await test.step( 'adds exactly one microphone button', async () => {
			await expect( button ).toHaveCount( 1 );
			await expect( button ).toBeVisible();
			await expect( input ).toHaveCount( 1 );
		} );

		// Keep a screenshot of every search form for a quick visual check.
		const screenshot = await form.screenshot( {
			animations: 'disabled',
			path: path.join(
				process.env.WP_ARTIFACTS_PATH || 'artifacts',
				'compat-screenshots',
				`${ target.slug }.png`
			),
		} );

		await testInfo.attach( 'search form', {
			body: screenshot,
			contentType: 'image/png',
		} );

		await test.step( 'places the button inside the search field', async () => {
			const inputBox = await input.boundingBox();
			const buttonBox = await button.boundingBox();

			expect( buttonBox.height ).toBeGreaterThan( 0 );
			expect( buttonBox.y ).toBeGreaterThanOrEqual(
				inputBox.y - TOLERANCE
			);
			expect( buttonBox.y + buttonBox.height ).toBeLessThanOrEqual(
				inputBox.y + inputBox.height + TOLERANCE
			);
			expect( buttonBox.x ).toBeGreaterThanOrEqual(
				inputBox.x - TOLERANCE
			);
			expect( buttonBox.x + buttonBox.width ).toBeLessThanOrEqual(
				inputBox.x + inputBox.width + TOLERANCE
			);
		} );

		await test.step( 'does not cover other elements in the search field', async () => {
			// Like icons that themes place inside the search field.
			const covered = await button.evaluate( ( buttonEl ) => {
				const field = buttonEl
					.closest( '.voice-search-wrapper' )
					.querySelector( '.voice-search-input' );
				const buttonRect = buttonEl.getBoundingClientRect();
				const fieldRect = field.getBoundingClientRect();
				const intersects = ( a, b ) =>
					Math.min( a.right, b.right ) - Math.max( a.left, b.left ) >
						1 &&
					Math.min( a.bottom, b.bottom ) - Math.max( a.top, b.top ) >
						1;

				return [
					...buttonEl
						.closest( '.voice-search-wrapper' )
						.querySelectorAll( '*' ),
				]
					.filter(
						( el ) =>
							! buttonEl.contains( el ) &&
							! el.contains( buttonEl ) &&
							! el.contains( field ) &&
							el !== field &&
							! el.classList.contains( 'voice-search-status' )
					)
					.filter( ( el ) => {
						const rect = el.getBoundingClientRect();
						const style = window.getComputedStyle( el );
						return (
							rect.width > 0 &&
							rect.height > 0 &&
							style.visibility !== 'hidden' &&
							Number( style.opacity ) > 0 &&
							// Ignore overlays spanning the field, like the
							// autocomplete inputs of live search plugins.
							rect.width < fieldRect.width / 2 &&
							// Only elements that sit inside the search field.
							intersects( rect, fieldRect ) &&
							intersects( rect, buttonRect )
						);
					} )
					.map( ( el ) => el.outerHTML.slice( 0, 120 ) );
			} );

			expect( covered ).toEqual( [] );
		} );

		await test.step( 'fills the search field with the transcript', async () => {
			await button.click();
			expect( await speechRecognition.isListening() ).toBe( true );

			await speechRecognition.say( 'hello world' );

			await expect( input ).toHaveValue( 'Hello world' );
			expect(
				await page.evaluate( () => window.__vsInputEvents )
			).toBeGreaterThan( 0 );
		} );

		await test.step( 'submits the search when done', async () => {
			await speechRecognition.stopListening();

			await expect
				.poll(
					() =>
						page
							.evaluate( () =>
								Number(
									window.sessionStorage.getItem(
										'vsSubmits'
									) || 0
								)
							)
							// The page may be navigating.
							.catch( () => 0 ),
					{ timeout: 15_000 }
				)
				.toBeGreaterThan( 0 );
		} );
	} );
} );
