<?php
/**
 * Main plugin functionality.
 *
 * @package VoiceSearch
 */

namespace VoiceSearch;

/**
 * Bootstraps the plugin by hooking into actions and filters.
 *
 * @return void
 */
function bootstrap() {
	add_action( 'wp_enqueue_scripts', __NAMESPACE__ . '\enqueue_scripts' );
	add_action( 'admin_notices', __NAMESPACE__ . '\render_activation_notice' );
}

/**
 * Name of the transient that flags a fresh plugin activation.
 */
const ACTIVATION_TRANSIENT = 'voice_search_activated';

/**
 * Runs on plugin activation.
 *
 * Schedules a one-time admin notice that tells the user whether their
 * browser supports speech recognition.
 *
 * @return void
 */
function activate() {
	set_transient( ACTIVATION_TRANSIENT, true, HOUR_IN_SECONDS );
}

/**
 * Renders a one-time admin notice after the plugin has been activated.
 *
 * Speech recognition support can only be detected in the browser, so both
 * messages are printed and a small inline script shows the one that applies.
 *
 * @return void
 */
function render_activation_notice() {
	if ( ! get_transient( ACTIVATION_TRANSIENT ) || ! current_user_can( 'activate_plugins' ) ) {
		return;
	}

	delete_transient( ACTIVATION_TRANSIENT );

	?>
	<div id="voice-search-activation-notice" class="notice is-dismissible" hidden>
		<p class="voice-search-supported">
			<?php esc_html_e( 'Voice Search is active. Visitors can now search your site with their voice using the microphone button in search forms.', 'voice-search' ); ?>
		</p>
		<p class="voice-search-unsupported">
			<?php esc_html_e( 'Voice Search is active, but your current browser does not support speech recognition, so you will not see the microphone button in search forms. Visitors using a supported browser, such as Chrome, Edge, Safari, or Firefox on desktop, will see it.', 'voice-search' ); ?>
		</p>
	</div>
	<?php

	$script = <<<'JS'
( function () {
	var notice = document.getElementById( 'voice-search-activation-notice' );
	var supported =
		'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;

	notice.classList.add( supported ? 'notice-success' : 'notice-warning' );
	notice
		.querySelector(
			supported ? '.voice-search-unsupported' : '.voice-search-supported'
		)
		.remove();
	notice.hidden = false;
} )();
JS;

	if ( function_exists( 'wp_print_inline_script_tag' ) ) {
		wp_print_inline_script_tag( $script );
	} else {
		echo '<script>' . $script . '</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}

/**
 * Enqueues scripts and styles.
 *
 * @return void
 */
function enqueue_scripts() {
	$asset_file = dirname( __DIR__ ) . '/build/voice-search.asset.php';
	$asset      = is_readable( $asset_file ) ? require $asset_file : array();

	$asset['dependencies'] = isset( $asset['dependencies'] ) ? $asset['dependencies'] : array();
	$asset['version']      = isset( $asset['version'] ) ? $asset['version'] : '';

	wp_enqueue_script(
		'voice-search',
		plugins_url( 'build/voice-search.js', __DIR__ ),
		$asset['dependencies'],
		$asset['version'],
		true
	);

	wp_set_script_translations( 'voice-search', 'voice-search' );

	wp_enqueue_style(
		'voice-search',
		plugins_url( 'build/voice-search.css', __DIR__ ),
		array(),
		$asset['version'],
		'screen'
	);

	wp_style_add_data( 'voice-search', 'rtl', 'replace' );
}
