/**
 * Helper for driving a fake Web Speech API implementation from tests.
 *
 * Automated browsers have no microphone or speech recognition service to talk
 * to, so the real API can't be used in tests.
 * The plugin only ever talks to the API through a handful of methods and
 * events, so tests replace the constructor with a fake one that can be
 * controlled from the test.
 */
class SpeechRecognition {
	/**
	 * @param {Object}                          options      Options.
	 * @param {import('@playwright/test').Page} options.page Playwright page.
	 */
	constructor( { page } ) {
		this.page = page;
	}

	/**
	 * Installs the fake speech recognition implementation.
	 *
	 * By default the constructor is only exposed as `webkitSpeechRecognition`,
	 * like in Safari. Pass `{ prefixed: false }` to only expose the standard
	 * `SpeechRecognition` constructor instead.
	 *
	 * Must be called before navigating to the page under test.
	 *
	 * @param {Object}  [options]          Options.
	 * @param {boolean} [options.prefixed] Whether to use the prefixed name.
	 * @return {Promise<void>}
	 */
	async mock( { prefixed = true } = {} ) {
		await this.page.addInitScript( ( usePrefix ) => {
			const instances = [];

			class SpeechRecognitionMock {
				constructor() {
					this.continuous = false;
					this.interimResults = false;
					this.lang = '';
					this.started = false;
					this.onstart = null;
					this.onend = null;
					this.onresult = null;
					this.onerror = null;

					instances.push( this );
				}

				start() {
					if ( this.started ) {
						throw new Error( 'recognition has already started' );
					}

					// Like a browser where microphone access was denied:
					// `error` fires, but the session never starts.
					if ( window.__voiceSearchDenyPermission ) {
						setTimeout( () =>
							this.onerror?.( {
								type: 'error',
								error: 'not-allowed',
								message: '',
							} )
						);
						return;
					}

					this.started = true;
					this.onstart?.( { type: 'start' } );
				}

				stop() {
					if ( ! this.started ) {
						return;
					}

					this.started = false;
					this.onend?.( { type: 'end' } );
				}

				abort() {
					this.stop();
				}
			}

			delete window.SpeechRecognition;
			delete window.webkitSpeechRecognition;

			if ( usePrefix ) {
				window.webkitSpeechRecognition = SpeechRecognitionMock;
			} else {
				window.SpeechRecognition = SpeechRecognitionMock;
			}

			window.__voiceSearchSpeechRecognition = {
				// The instance that is currently listening, if any.
				get active() {
					return instances.find( ( { started } ) => started );
				},
				isListening() {
					return Boolean( this.active );
				},
				say( transcript ) {
					const recognition = this.active;

					if ( ! recognition ) {
						throw new Error( 'recognition has not been started' );
					}

					const result = [ { transcript, confidence: 1 } ];
					result.isFinal = true;

					recognition.onresult?.( {
						type: 'result',
						resultIndex: 0,
						results: [ result ],
					} );
				},
				stop() {
					const recognition = this.active;

					if ( ! recognition ) {
						throw new Error( 'recognition has not been started' );
					}

					recognition.stop();
				},
				fail( error, end ) {
					const recognition = this.active;

					if ( ! recognition ) {
						throw new Error( 'recognition has not been started' );
					}

					recognition.onerror?.( {
						type: 'error',
						error,
						message: '',
					} );

					if ( end ) {
						recognition.stop();
					}
				},
			};
		}, prefixed );
	}

	/**
	 * Simulates a browser without support for the Web Speech API.
	 *
	 * Must be called before navigating to the page under test.
	 *
	 * @return {Promise<void>}
	 */
	async disable() {
		await this.page.addInitScript( () => {
			delete window.SpeechRecognition;
			delete window.webkitSpeechRecognition;
		} );
	}

	/**
	 * Simulates a visitor that denies (or dismisses) the microphone
	 * permission prompt.
	 *
	 * Must be called before navigating to the page under test.
	 *
	 * @return {Promise<void>}
	 */
	async denyPermission() {
		await this.page.addInitScript( () => {
			window.__voiceSearchDenyPermission = true;
		} );
	}

	/**
	 * Emits an error, followed by the end of the recognition session.
	 *
	 * Browsers fire `end` in a separate task after `error`. Pass
	 * `{ end: false }` to only emit the error, so that the gap in between can
	 * be tested.
	 *
	 * @param {string}  error         Error code, e.g. `network` or `no-speech`.
	 * @param {Object}  [options]     Options.
	 * @param {boolean} [options.end] Whether to also end the session.
	 * @return {Promise<void>}
	 */
	async fail( error, { end = true } = {} ) {
		await this.page.evaluate(
			( [ code, shouldEnd ] ) =>
				window.__voiceSearchSpeechRecognition.fail( code, shouldEnd ),
			[ error, end ]
		);
	}

	/**
	 * Emits a final recognition result.
	 *
	 * @param {string} transcript Recognized text.
	 * @return {Promise<void>}
	 */
	async say( transcript ) {
		await this.page.evaluate(
			( text ) => window.__voiceSearchSpeechRecognition.say( text ),
			transcript
		);
	}

	/**
	 * Ends the current recognition session, like the speech engine does after
	 * a period of silence.
	 *
	 * @return {Promise<void>}
	 */
	async stopListening() {
		await this.page.evaluate( () =>
			window.__voiceSearchSpeechRecognition.stop()
		);
	}

	/**
	 * Whether a recognition session is currently running.
	 *
	 * @return {Promise<boolean>} Whether the fake engine is listening.
	 */
	async isListening() {
		return this.page.evaluate( () =>
			window.__voiceSearchSpeechRecognition.isListening()
		);
	}
}

module.exports = { SpeechRecognition };
