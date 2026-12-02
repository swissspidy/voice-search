/**
 * Internal dependencies
 */
const { test, expect } = require( '../fixtures' );

const FORM_CLASS = 'voice-search-position-form';
const HIDDEN_FORM_CLASS = 'voice-search-hidden-form';

const POST_CONTENT = `<!-- wp:search {"label":"Search","showLabel":false,"buttonText":"Search","className":"${ FORM_CLASS }"} /-->`;

// A plain search form that is not rendered initially, like search forms in
// collapsed menus or modals.
const HIDDEN_POST_CONTENT = `<!-- wp:html -->
<form role="search" class="${ HIDDEN_FORM_CLASS }" style="display:none"><input type="search" name="s" style="height:40px"></form>
<!-- /wp:html -->`;

const ICON_FORM_CLASS = 'voice-search-icon-form';

// A theme that places its own search icon inside the end of the field.
const ICON_POST_CONTENT = `<!-- wp:html -->
<form role="search" class="${ ICON_FORM_CLASS }" style="position:relative;width:300px"><input type="search" name="s" style="box-sizing:border-box;width:300px;height:40px;margin:0"><span class="theme-search-icon" style="position:absolute;top:8px;right:8px;width:24px;height:24px;background:#000"></span></form>
<!-- /wp:html -->`;

const NARROW_FORM_CLASS = 'voice-search-narrow-form';

// A narrow field with an icon at its start, which leaves no room for the
// button next to the icon inside the field.
const NARROW_POST_CONTENT = `<!-- wp:html -->
<form role="search" class="${ NARROW_FORM_CLASS }" style="position:relative;width:100px;overflow:hidden"><input type="search" name="s" style="box-sizing:border-box;width:100px;height:80px;margin:0"><span class="theme-search-icon" style="position:absolute;top:20px;left:0;width:40px;height:40px;background:#000"></span></form>
<!-- /wp:html -->`;

const FLEX_FORM_CLASS = 'voice-search-flex-form';

// A fixed-size flex form with a label next to a fixed-width search field, so
// that the field can move or change its padding without either the form or
// the field's content box changing size.
const FLEX_POST_CONTENT = `<!-- wp:html -->
<form role="search" class="${ FLEX_FORM_CLASS }" style="display:flex;align-items:flex-start;width:500px;height:150px;transform-origin:0 0"><span class="voice-search-flex-label" style="flex:none;width:50px">Search</span><input type="search" name="s" style="flex:none;box-sizing:content-box;width:200px;height:40px;padding:0;margin:0"></form>
<!-- /wp:html -->`;

// Allow for sub-pixel rounding.
const TOLERANCE = 1.5;

/**
 * Returns the bounding boxes of the search field and the microphone button.
 *
 * @param {import('@playwright/test').Locator} form Search form.
 * @return {Promise<{input: DOMRect, button: DOMRect}>} Bounding boxes.
 */
async function getBoxes( form ) {
	return form.evaluate( ( el ) => {
		const toJSON = ( rect ) => ( {
			top: rect.top,
			right: rect.right,
			bottom: rect.bottom,
			left: rect.left,
			width: rect.width,
			height: rect.height,
		} );

		return {
			input: toJSON(
				el.querySelector( 'input[name="s"]' ).getBoundingClientRect()
			),
			button: toJSON(
				el
					.querySelector( '.voice-search-button' )
					.getBoundingClientRect()
			),
		};
	} );
}

/**
 * Asserts that the button sits at the end of the search field and is
 * vertically centered within it.
 *
 * @param {import('@playwright/test').Locator} form       Search form.
 * @param {Object}                             [opts]     Options.
 * @param {boolean}                            [opts.rtl] Whether the page is RTL.
 */
async function expectButtonInsideField( form, { rtl = false } = {} ) {
	await expect
		.poll( async () => {
			const { input, button } = await getBoxes( form );

			const inputCenter = input.top + input.height / 2;
			const buttonCenter = button.top + button.height / 2;
			const endOffset = rtl
				? button.left - input.left
				: input.right - button.right;

			return (
				button.height > 0 &&
				Math.abs( button.height - 0.8 * input.height ) <= TOLERANCE &&
				Math.abs( buttonCenter - inputCenter ) <= TOLERANCE &&
				Math.abs( endOffset ) <= TOLERANCE
			);
		} )
		.toBe( true );
}

test.describe( 'Button position', () => {
	let postLink;
	let hiddenPostLink;
	let flexPostLink;
	let iconPostLink;
	let narrowPostLink;

	test.beforeAll( async ( { requestUtils } ) => {
		const post = await requestUtils.createPost( {
			title: 'Voice Search Position',
			content: POST_CONTENT,
			status: 'publish',
		} );

		postLink = post.link;

		const hiddenPost = await requestUtils.createPost( {
			title: 'Voice Search Hidden Form',
			content: HIDDEN_POST_CONTENT,
			status: 'publish',
		} );

		hiddenPostLink = hiddenPost.link;

		const flexPost = await requestUtils.createPost( {
			title: 'Voice Search Flex Form',
			content: FLEX_POST_CONTENT,
			status: 'publish',
		} );

		flexPostLink = flexPost.link;

		const iconPost = await requestUtils.createPost( {
			title: 'Voice Search Icon Form',
			content: ICON_POST_CONTENT,
			status: 'publish',
		} );

		iconPostLink = iconPost.link;

		const narrowPost = await requestUtils.createPost( {
			title: 'Voice Search Narrow Form',
			content: NARROW_POST_CONTENT,
			status: 'publish',
		} );

		narrowPostLink = narrowPost.link;
	} );

	test.afterAll( async ( { requestUtils } ) => {
		await requestUtils.deleteAllPosts();
	} );

	test.beforeEach( async ( { speechRecognition } ) => {
		await speechRecognition.mock();
	} );

	test( 'places the button at the end of the search field', async ( {
		page,
	} ) => {
		await page.goto( postLink );

		await expectButtonInsideField( page.locator( `form.${ FORM_CLASS }` ) );
	} );

	test( 'does not use !important inline styles', async ( { page } ) => {
		await page.goto( postLink );

		const style = await page
			.locator( `form.${ FORM_CLASS } .voice-search-button` )
			.getAttribute( 'style' );

		expect( style ).not.toContain( 'important' );
	} );

	test( 'follows the search field when the window is resized', async ( {
		page,
	} ) => {
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );
		await expectButtonInsideField( form );

		await page.setViewportSize( { width: 360, height: 640 } );
		await expectButtonInsideField( form );

		await page.setViewportSize( { width: 1280, height: 720 } );
		await expectButtonInsideField( form );
	} );

	test( 'follows the search field when its size changes', async ( {
		page,
	} ) => {
		await page.goto( postLink );

		const form = page.locator( `form.${ FORM_CLASS }` );
		await expectButtonInsideField( form );

		await page.addStyleTag( {
			content: `.${ FORM_CLASS } input[name="s"] { height: 80px; font-size: 30px; }`,
		} );

		await expectButtonInsideField( form );
	} );

	test( 'places the button once a hidden search form is shown', async ( {
		page,
	} ) => {
		await page.goto( hiddenPostLink );

		const form = page.locator( `form.${ HIDDEN_FORM_CLASS }` );
		await expect( form ).toBeHidden();

		await form.evaluate( ( el ) => ( el.style.display = '' ) );

		await expect( form ).toBeVisible();
		await expectButtonInsideField( form );
	} );

	test( 'follows the search field when it moves without resizing', async ( {
		page,
	} ) => {
		await page.goto( flexPostLink );

		const form = page.locator( `form.${ FLEX_FORM_CLASS }` );
		await expectButtonInsideField( form );

		// Neither the form nor the field change size, but the field moves.
		await form
			.locator( '.voice-search-flex-label' )
			.evaluate( ( el ) => ( el.style.width = '150px' ) );

		await expectButtonInsideField( form );
	} );

	test( 'follows the search field when only its margin changes', async ( {
		page,
	} ) => {
		await page.goto( flexPostLink );

		const form = page.locator( `form.${ FLEX_FORM_CLASS }` );
		await expectButtonInsideField( form );

		// Moves the field without resizing it or anything around it.
		await form
			.locator( 'input[name="s"]' )
			.evaluate( ( el ) => ( el.style.margin = '30px 0 0 40px' ) );

		await expectButtonInsideField( form );
	} );

	test( 'follows the search field after a class change with a transition', async ( {
		page,
	} ) => {
		await page.goto( flexPostLink );

		const form = page.locator( `form.${ FLEX_FORM_CLASS }` );
		await expectButtonInsideField( form );

		await page.addStyleTag( {
			content: `.${ FLEX_FORM_CLASS } input { transition: margin 0.3s; }
				.${ FLEX_FORM_CLASS }.is-moved input { margin-inline-start: 60px !important; }`,
		} );

		// Wait for the transition to finish, so that the field has moved.
		await form.evaluate(
			( el ) =>
				new Promise( ( resolve ) => {
					el.querySelector( 'input[name="s"]' ).addEventListener(
						'transitionend',
						resolve,
						{ once: true }
					);
					el.classList.add( 'is-moved' );
				} )
		);

		await expectButtonInsideField( form );
	} );

	test( 'follows the search field when its padding changes', async ( {
		page,
	} ) => {
		await page.goto( flexPostLink );

		const form = page.locator( `form.${ FLEX_FORM_CLASS }` );
		await expectButtonInsideField( form );

		// Only the field's border box changes, not its content box.
		await form
			.locator( 'input[name="s"]' )
			.evaluate( ( el ) => ( el.style.paddingBlock = '20px' ) );

		await expectButtonInsideField( form );
	} );

	test( 'sizes the button correctly in a scaled search form', async ( {
		page,
	} ) => {
		await page.goto( flexPostLink );

		const form = page.locator( `form.${ FLEX_FORM_CLASS }` );
		await form.evaluate( ( el ) => ( el.style.transform = 'scale(0.5)' ) );

		// Transforms do not affect layout, so trigger a recalculation.
		await page.setViewportSize( { width: 1000, height: 700 } );

		await expectButtonInsideField( form );
	} );

	test( 'keeps a button resized by the theme vertically centered', async ( {
		page,
	} ) => {
		await page.goto( flexPostLink );

		const form = page.locator( `form.${ FLEX_FORM_CLASS }` );

		// Themes can override the button's size, since it no longer uses
		// `!important` inline styles.
		await page.addStyleTag( {
			content: `.${ FLEX_FORM_CLASS } .voice-search-button { height: 20px !important; }`,
		} );

		// Trigger a recalculation.
		await page.setViewportSize( { width: 1000, height: 700 } );

		await expect
			.poll( async () => {
				const { input, button } = await getBoxes( form );

				return (
					button.height === 20 &&
					Math.abs(
						button.top +
							button.height / 2 -
							( input.top + input.height / 2 )
					) <= TOLERANCE
				);
			} )
			.toBe( true );
	} );

	test( 'does not cover icons inside the search field', async ( {
		page,
	} ) => {
		await page.goto( iconPostLink );

		const form = page.locator( `form.${ ICON_FORM_CLASS }` );
		const button = form.locator( '.voice-search-button' );
		const icon = form.locator( '.theme-search-icon' );

		await expect( button ).toBeVisible();

		await expect
			.poll( async () => {
				const buttonBox = await button.boundingBox();
				const iconBox = await icon.boundingBox();
				return buttonBox.x + buttonBox.width <= iconBox.x + 1;
			} )
			.toBe( true );
	} );

	test( 'keeps the button inside the field if there is no room next to an icon', async ( {
		page,
	} ) => {
		await page.goto( narrowPostLink );

		const form = page.locator( `form.${ NARROW_FORM_CLASS }` );

		await expectButtonInsideField( form );
	} );

	test( 'places the button at the start of the field in RTL', async ( {
		page,
	} ) => {
		// Switch the page direction before the plugin initializes, which
		// happens on `DOMContentLoaded`.
		await page.addInitScript( () => {
			document.addEventListener( 'readystatechange', () => {
				if ( document.readyState === 'interactive' ) {
					document.documentElement.dir = 'rtl';
				}
			} );
		} );

		await page.goto( postLink );

		await expectButtonInsideField( page.locator( `form.${ FORM_CLASS }` ), {
			rtl: true,
		} );
	} );
} );
