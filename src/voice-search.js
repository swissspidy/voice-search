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
	const speechInputWrappers = document.querySelectorAll(
		'form[role=search],search form,form[class=searchform],form[id=searchform],input.search-field'
	);

	[ ...speechInputWrappers ].forEach( ( speechInputWrapper ) => {
		initializeVoiceSearch( speechInputWrapper, SpeechRecognition );
	} );
} );
