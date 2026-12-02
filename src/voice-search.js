/**
 * Voice Search
 *
 * Copyright (c) 2015 Pascal Birchler
 * Licensed under the GPLv2+ license.
 *
 * The original script was released by Daniel Hug under the MIT license.
 */

import domReady from '@wordpress/dom-ready';

import { getSpeechRecognition, initializeVoiceSearch } from './utils';
import './voice-search.css';

domReady( () => {
	const SpeechRecognition = getSpeechRecognition();

	if ( ! SpeechRecognition ) {
		return;
	}

	// Get all search forms.
	// Since WordPress 7.2, the Search block can render a `<search>` landmark
	// wrapping a plain `<form>` without a `role` attribute.
	// Also includes any form with a WordPress search field (`s`), which is
	// how plugins like GeoDirectory render their search forms.
	const elements = document.querySelectorAll(
		'form[role=search],search form,form.searchform,form#searchform,input.search-field,input[name=s]'
	);

	// A search field on its own stands for the form it belongs to. A form
	// can match more than one selector, so only initialize it once.
	const speechInputWrappers = new Set(
		[ ...elements ]
			.map( ( element ) =>
				element.matches( 'input' ) ? element.form : element
			)
			// The admin bar's search form is too small for a microphone button.
			.filter( ( form ) => form && form.id !== 'adminbarsearch' )
	);

	speechInputWrappers.forEach( ( speechInputWrapper ) => {
		initializeVoiceSearch( speechInputWrapper, SpeechRecognition );
	} );
} );
