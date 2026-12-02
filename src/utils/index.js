import { __ } from '@wordpress/i18n';

// Courtesy of Material icons.
const MICROPHONE = `
<svg xmlns="http://www.w3.org/2000/svg" height="30" viewBox="0 0 24 24" width="30">
	<path d="M0 0h24v24H0z" fill="none"/>
	<path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"/>
</svg>`;

/**
 * Capitalize a string.
 *
 * @param {string} str Input string.
 * @return {string} Capitalized string.
 */
export function capitalize( str ) {
	return str.length ? str[ 0 ].toUpperCase() + str.slice( 1 ) : str;
}

const PATIENCE = 3;

/**
 * Parses a CSS pixel value such as `1.5px`.
 *
 * @param {string} value CSS value.
 * @return {number} Number of pixels, or 0.
 */
function toPixels( value ) {
	const pixels = parseFloat( value );
	return isNaN( pixels ) ? 0 : pixels;
}

/**
 * Returns how much an element is scaled by CSS transforms.
 *
 * @param {number} renderedSize Size including transforms, from `getBoundingClientRect()`.
 * @param {number} layoutSize   Size without transforms, e.g. `offsetWidth`.
 * @return {number} Scale factor, or 1 if the element is not noticeably scaled.
 */
function getScale( renderedSize, layoutSize ) {
	if ( ! layoutSize ) {
		return 1;
	}

	const scale = renderedSize / layoutSize;

	// `offsetWidth` and `offsetHeight` are rounded to whole pixels, so ignore
	// tiny differences to keep the unscaled case exact.
	return Math.abs( scale - 1 ) < 0.01 ? 1 : scale;
}

/**
 * Sizes the microphone button and places it at the end of the search field.
 *
 * The button is absolutely positioned within the search form, so its position
 * depends on where the search field is within the form. Since that can change
 * at any time, this is called again whenever the layout changes.
 *
 * Uses regular inline styles (no `!important`), so that themes can still
 * override them if needed.
 *
 * @param {HTMLElement}       wrapper Search form, the button's containing block.
 * @param {HTMLInputElement}  input   Search field.
 * @param {HTMLButtonElement} button  Microphone button.
 */
export function positionButton( wrapper, input, button ) {
	const inputRect = input.getBoundingClientRect();

	// The search field is not rendered (yet), e.g. in a collapsed menu.
	if ( ! inputRect.width || ! inputRect.height ) {
		return;
	}

	const wrapperRect = wrapper.getBoundingClientRect();
	const wrapperStyle = window.getComputedStyle( wrapper );
	const isRtl = wrapperStyle.direction === 'rtl';

	// Bounding rectangles include CSS transforms (e.g. `scale()`) of the form
	// and its ancestors, but the button's styles are applied before those
	// transforms. Convert the measurements back to untransformed pixels.
	const scaleX = getScale( wrapperRect.width, wrapper.offsetWidth );
	const scaleY = getScale( wrapperRect.height, wrapper.offsetHeight );

	const inputHeight = inputRect.height / scaleY;

	// Absolute positioning is relative to the padding box of the form,
	// while the bounding rectangles include its border.
	const top =
		( inputRect.top - wrapperRect.top ) / scaleY -
		toPixels( wrapperStyle.borderTopWidth );
	let inlineEnd = isRtl
		? ( inputRect.left - wrapperRect.left ) / scaleX -
			toPixels( wrapperStyle.borderLeftWidth )
		: ( wrapperRect.right - inputRect.right ) / scaleX -
			toPixels( wrapperStyle.borderRightWidth );

	const buttonSize = Math.round( 0.8 * inputHeight );

	button.style.width = `${ buttonSize }px`;
	button.style.height = `${ buttonSize }px`;
	// Center the button using its actual height, which can differ from
	// `buttonSize` if a theme overrides it.
	const buttonHeight = button.offsetHeight || buttonSize;
	button.style.top = `${ top + ( inputHeight - buttonHeight ) / 2 }px`;
	button.style.insetInlineEnd = `${ inlineEnd }px`;

	// Some themes, like Kadence, place a search icon inside the field, right
	// where the button would go. Move the button next to such elements, as
	// long as it still fits inside the field.
	const defaultInlineEnd = inlineEnd;

	for ( let attempt = 0; attempt < 3; attempt++ ) {
		const buttonRect = button.getBoundingClientRect();
		const obstacle = findObstacle( wrapper, input, button, buttonRect );

		if ( ! obstacle ) {
			break;
		}

		const shift = isRtl
			? obstacle.right - buttonRect.left
			: buttonRect.right - obstacle.left;
		const fits = isRtl
			? buttonRect.right + shift <= inputRect.right
			: buttonRect.left - shift >= inputRect.left;

		if ( ! fits ) {
			// Better to overlap the obstacle than to end up outside the field.
			inlineEnd = defaultInlineEnd;
			button.style.insetInlineEnd = `${ inlineEnd }px`;
			break;
		}

		inlineEnd += shift / scaleX;
		button.style.insetInlineEnd = `${ inlineEnd }px`;
	}
}

/**
 * Finds an element inside the search field that the button overlaps.
 *
 * Only considers small elements, like icons. Elements that span most of the
 * field, like the overlay inputs some live search plugins use, are ignored.
 *
 * @param {HTMLElement}       wrapper    Search form.
 * @param {HTMLInputElement}  input      Search field.
 * @param {HTMLButtonElement} button     Microphone button.
 * @param {DOMRect}           buttonRect The button's current position.
 * @return {DOMRect|undefined} The overlapped element's position, if any.
 */
function findObstacle( wrapper, input, button, buttonRect ) {
	const inputRect = input.getBoundingClientRect();
	const intersects = ( a, b ) =>
		Math.min( a.right, b.right ) - Math.max( a.left, b.left ) > 1 &&
		Math.min( a.bottom, b.bottom ) - Math.max( a.top, b.top ) > 1;

	for ( const element of wrapper.querySelectorAll( '*' ) ) {
		if (
			element === input ||
			button.contains( element ) ||
			element.contains( input ) ||
			element.classList.contains( 'voice-search-status' )
		) {
			continue;
		}

		const rect = element.getBoundingClientRect();

		if (
			rect.width > 0 &&
			rect.height > 0 &&
			rect.width < inputRect.width / 2 &&
			intersects( rect, inputRect ) &&
			intersects( rect, buttonRect ) &&
			window.getComputedStyle( element ).visibility !== 'hidden'
		) {
			return rect;
		}
	}
}

/**
 * Returns the browser's Speech Recognition constructor, if any.
 *
 * Prefers the standard `SpeechRecognition` constructor (Chrome and Edge 139+,
 * Firefox 160+) and falls back to the prefixed `webkitSpeechRecognition`,
 * which is all that Safari and older Chromium versions provide.
 *
 * @return {(new () => SpeechRecognition)|undefined} Speech Recognition constructor.
 */
export function getSpeechRecognition() {
	return window.SpeechRecognition || window.webkitSpeechRecognition;
}

export function initializeVoiceSearch(
	speechInputWrapper,
	SpeechRecognition = getSpeechRecognition()
) {
	// Find the search input. Some plugins, like Ajax Search Lite, use a
	// different name, so fall back to the first search field.
	const inputEl =
		speechInputWrapper.querySelector( 'input[name=s]' ) ||
		speechInputWrapper.querySelector( 'input[name=search]' ) ||
		speechInputWrapper.querySelector( 'input[type=search]:not(:disabled)' );
	if ( null === inputEl ) {
		return;
	}

	speechInputWrapper.classList.add( 'voice-search-wrapper' );
	inputEl.classList.add( 'voice-search-input' );

	// Add some markup to the search form

	const voiceSearchButton = document.createElement( 'button' );
	voiceSearchButton.setAttribute( 'class', 'voice-search-button' );
	// Not a submit button, so that pressing Enter in the search field still
	// submits the search, and pressing Enter on the button starts listening.
	voiceSearchButton.setAttribute( 'type', 'button' );
	voiceSearchButton.setAttribute( 'aria-pressed', 'false' );

	const screenReaderText = document.createElement( 'span' );
	screenReaderText.setAttribute( 'class', 'voice-search-screen-reader-text' );
	screenReaderText.appendChild(
		document.createTextNode( __( 'Speech Input', 'voice-search' ) )
	);
	voiceSearchButton.appendChild( screenReaderText );

	const microphoneIcon = document.createElement( 'span' );
	microphoneIcon.setAttribute( 'class', 'voice-search-mic' );
	microphoneIcon.innerHTML = MICROPHONE;
	voiceSearchButton.appendChild( microphoneIcon );

	speechInputWrapper.appendChild( voiceSearchButton );

	// Shows and announces why voice search did not work.
	const statusMessage = document.createElement( 'span' );
	statusMessage.setAttribute( 'class', 'voice-search-status' );
	statusMessage.setAttribute( 'role', 'status' );
	speechInputWrapper.appendChild( statusMessage );

	positionButton( speechInputWrapper, inputEl, voiceSearchButton );

	// Keep the button in place when the layout changes, e.g. when the window
	// is resized or a search form that was initially hidden becomes visible.
	const reposition = () =>
		positionButton( speechInputWrapper, inputEl, voiceSearchButton );

	if ( 'ResizeObserver' in window ) {
		const resizeObserver = new window.ResizeObserver( reposition );

		// Watch the border box, so that padding and border changes count too.
		const observe = ( el ) =>
			resizeObserver.observe( el, { box: 'border-box' } );

		observe( speechInputWrapper );

		// The search field can also move without being resized itself, e.g.
		// when a label next to it gets wider. Watch the field and every element
		// around it (and around each of its ancestors) within the form, since
		// those are what push it around. The button itself is left out, as
		// resizing it here would otherwise trigger another round.
		for (
			let el = inputEl;
			el && el !== speechInputWrapper;
			el = el.parentElement
		) {
			for ( const sibling of el.parentElement.children ) {
				if ( sibling !== voiceSearchButton ) {
					observe( sibling );
				}
			}
		}
	}

	// The field can also move without anything being resized, e.g. when a
	// script changes its margin or toggles a class on the form. Changes to
	// the button itself are ignored, as positioning it would otherwise
	// trigger another round.
	if ( 'MutationObserver' in window ) {
		const mutationObserver = new window.MutationObserver( ( mutations ) => {
			if (
				mutations.some(
					( { target } ) => ! voiceSearchButton.contains( target )
				)
			) {
				reposition();
			}
		} );

		mutationObserver.observe( speechInputWrapper, {
			attributes: true,
			attributeFilter: [ 'style', 'class' ],
			subtree: true,
		} );
	}

	// Class changes often start a CSS transition, so check again once it ends.
	speechInputWrapper.addEventListener( 'transitionend', ( event ) => {
		// Ignore the button's own transitions, which themes may add to all
		// buttons, as repositioning would otherwise start another one.
		if ( ! voiceSearchButton.contains( event.target ) ) {
			reposition();
		}
	} );

	window.addEventListener( 'resize', reposition );

	// Setup recognition
	let finalTranscript = '';
	let recognizing = false;
	let timeout;
	let submitTimeout;
	let oldPlaceholder = null;
	let previousValue = '';
	let hasError = false;
	let placeholderBeforeError = null;
	const recognition = new SpeechRecognition();
	recognition.continuous = true;

	function restartTimer() {
		timeout = setTimeout( () => {
			recognition.stop();
		}, PATIENCE * 1000 );
	}

	recognition.onstart = () => {
		oldPlaceholder = inputEl.placeholder;
		inputEl.placeholder = __( 'Start Talking…', 'voice-search' );
		recognizing = true;
		voiceSearchButton.classList.add( 'listening' );
		voiceSearchButton.setAttribute( 'aria-pressed', 'true' );
		restartTimer();
		clearTimeout( submitTimeout );
	};

	// Restores the UI after listening. Safe to call more than once, since
	// browsers may fire both `error` and `end`, or only `error` when the
	// session never started (e.g. when microphone access is denied).
	//
	// `recognizing` is only reset in `onend`: until then the session is still
	// active, and calling `start()` again would throw.
	function stopListening() {
		clearTimeout( timeout );
		voiceSearchButton.classList.remove( 'listening' );
		voiceSearchButton.setAttribute( 'aria-pressed', 'false' );
		if ( oldPlaceholder !== null ) {
			inputEl.placeholder = oldPlaceholder;
			oldPlaceholder = null;
		}

		// Nothing was recognized, so bring back what was typed before.
		if ( ! finalTranscript ) {
			inputEl.value = previousValue;
		}
	}

	// Shows why voice search did not work, both in the search field's
	// placeholder and in a status message below the form (which is also
	// announced by screen readers), until the visitor tries again or starts
	// typing. The placeholder alone is not enough, as it is hidden whenever
	// the field is not empty.
	function showError( message ) {
		if ( placeholderBeforeError === null ) {
			placeholderBeforeError = inputEl.placeholder;
		}
		inputEl.placeholder = message;
		statusMessage.textContent = message;
	}

	function clearError() {
		if ( placeholderBeforeError !== null ) {
			inputEl.placeholder = placeholderBeforeError;
			placeholderBeforeError = null;
		}
		statusMessage.textContent = '';
	}

	inputEl.addEventListener( 'input', clearError );

	recognition.onerror = ( event ) => {
		hasError = true;
		stopListening();

		switch ( event.error ) {
			// The visitor stopped it, or simply did not say anything.
			case 'aborted':
			case 'no-speech':
				break;
			case 'not-allowed':
			case 'service-not-allowed':
				showError(
					__( 'Microphone access is not allowed', 'voice-search' )
				);
				break;
			case 'language-not-supported':
				showError(
					__(
						'Voice search is not available in this language',
						'voice-search'
					)
				);
				break;
			default:
				showError(
					__(
						'Voice search is not available right now',
						'voice-search'
					)
				);
		}
	};

	recognition.onend = () => {
		recognizing = false;
		stopListening();

		// Only search for something that was actually said.
		if ( hasError || ! finalTranscript ) {
			return;
		}

		submitTimeout = setTimeout( () => {
			if ( ! recognizing ) {
				if ( typeof inputEl.form.requestSubmit !== 'undefined' ) {
					inputEl.form.requestSubmit();
				} else {
					inputEl.form.submit();
				}
			}
		}, 100 );
	};

	recognition.onresult = ( event ) => {
		clearTimeout( timeout );
		for ( let i = event.resultIndex; i < event.results.length; ++i ) {
			if ( event.results[ i ].isFinal ) {
				finalTranscript += event.results[ i ][ 0 ].transcript;
			}
		}
		finalTranscript = capitalize( finalTranscript );
		inputEl.value = finalTranscript;

		// Let other scripts, like live search plugins, know about the change.
		inputEl.dispatchEvent( new Event( 'input', { bubbles: true } ) );

		restartTimer();
	};

	voiceSearchButton.addEventListener(
		'click',
		( event ) => {
			event.preventDefault();
			if ( recognizing ) {
				recognition.stop();
				return;
			}
			clearError();
			previousValue = inputEl.value;
			hasError = false;
			inputEl.value = finalTranscript = '';
			recognition.start();
		},
		false
	);
}
