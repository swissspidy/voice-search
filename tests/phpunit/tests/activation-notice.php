<?php

class VoiceSearch_Activation_Notice_Test extends WP_UnitTestCase {
	/**
	 * Logs in a user who can activate plugins.
	 *
	 * On multisite, only network administrators can do that.
	 */
	private function set_up_plugin_admin() {
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );

		if ( is_multisite() ) {
			grant_super_admin( $user_id );
		}

		wp_set_current_user( $user_id );
	}

	public function tear_down() {
		delete_transient( \VoiceSearch\ACTIVATION_TRANSIENT );
		parent::tear_down();
	}

	public function test_activate_schedules_notice() {
		\VoiceSearch\activate();

		$this->assertNotFalse( get_transient( \VoiceSearch\ACTIVATION_TRANSIENT ) );
	}

	public function test_notice_is_hooked() {
		$this->assertSame(
			10,
			has_action( 'admin_notices', 'VoiceSearch\render_activation_notice' )
		);
	}

	public function test_notice_is_hooked_in_network_admin() {
		// After network activation, WordPress redirects to the Network Admin,
		// which fires `network_admin_notices` instead of `admin_notices`.
		$this->assertSame(
			10,
			has_action( 'network_admin_notices', 'VoiceSearch\render_activation_notice' )
		);
	}

	public function test_renders_notice_once_after_activation() {
		$this->set_up_plugin_admin();
		\VoiceSearch\activate();

		$output = get_echo( 'VoiceSearch\render_activation_notice' );

		$this->assertStringContainsString( 'id="voice-search-activation-notice"', $output );
		$this->assertStringContainsString( 'voice-search-supported', $output );
		$this->assertStringContainsString( 'voice-search-unsupported', $output );
		$this->assertStringContainsString( '<script', $output );

		$this->assertSame( '', get_echo( 'VoiceSearch\render_activation_notice' ) );
	}

	public function test_does_not_render_notice_without_activation() {
		$this->set_up_plugin_admin();

		$this->assertSame( '', get_echo( 'VoiceSearch\render_activation_notice' ) );
	}

	public function test_does_not_render_notice_for_users_who_cannot_activate_plugins() {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'editor' ) ) );
		\VoiceSearch\activate();

		$this->assertSame( '', get_echo( 'VoiceSearch\render_activation_notice' ) );
		$this->assertNotFalse(
			get_transient( \VoiceSearch\ACTIVATION_TRANSIENT ),
			'The notice should still be shown to the next user who can activate plugins.'
		);
	}
}
