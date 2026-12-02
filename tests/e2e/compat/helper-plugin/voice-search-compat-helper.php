<?php
/**
 * Plugin Name: Voice Search Compatibility Test Helper
 * Description: Only used by the Voice Search compatibility tests. Adds a shortcode that prints the active theme's search form.
 *
 * @package VoiceSearch
 */

add_shortcode(
	'voice_search_compat_search_form',
	static function () {
		return '<div class="voice-search-compat-search-form">' . get_search_form( array( 'echo' => false ) ) . '</div>';
	}
);
