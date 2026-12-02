# Voice Search
Contributors:      swissspidy
Donate link:       https://pascalbirchler.com
Tags:              voice, search, speech, recognition
Requires at least: 5.7
Tested up to:      7.2
Requires PHP:      7.4
Stable tag:        1.5.0
License:           GPLv2 or later
License URI:       http://www.gnu.org/licenses/gpl-2.0.html

Allows visitors to search the site using their voice.

## Description

Allows visitors to search the site using their voice. Works in browsers that support speech recognition, such as Chrome, Edge, Safari, and Firefox 160+ on desktop. See [this technical reference](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API) for more details.

See [this blog post](https://spinpress.com/wordpress-web-speech-api/ "Enabling Voice Search in WordPress Using The Web Speech API") for further information about the plugin.

## Installation

### Manual Installation

1. Upload the entire `/voice-search` directory to the `/wp-content/plugins/` directory.
2. Activate Voice Search through the 'Plugins' menu in WordPress.
3. Visit your website and start searching using your voice.

## Frequently Asked Questions

### Why is there no microphone button beneath the search form?

There could be many reasons for this:

* Your browser doesn't support the Speech Recognition API (check out the browser support [here](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition#browser_compatibility))
* Your theme doesn't use the `get_search_form()` function properly. The plugin relies on the default search form markup
* Your theme does some CSS things that prevents the microphone button from being displayed.

### Does this plugin still allow users to type or does it entirely replace typing with voice search?

No, users are still able to type in the search box whatever they want. Voice search is just a nice addition.

### How does it integrate with other search-enhancing plugins such as Relevanssi?

In my tests there weren't any problems with other plugins like Relevanssi.

## Screenshots

1. The microphone button added to the search form by the plugin.

## Changelog

### 1.5.0

* Requires WordPress 5.7 or newer.
* Tested up to WordPress 7.2.
* Added support for Firefox, which now supports speech recognition, and for the standard `SpeechRecognition` API.
* Added a notice after activation that says whether your browser supports voice search, also in the Network Admin.
* Added visible error messages, for example when microphone access is denied or the language is not supported.
* Added support for the `<search>` landmark markup of the Search block in WordPress 7.2.
* Improved compatibility with popular themes and plugins, including Astra, Kadence, GeneratePress, OceanWP, Ajax Search Lite and GeoDirectory.
* Improved the microphone button position, so it stays inside the search field on all screen sizes and no longer covers the theme's search icons.
* Improved keyboard and screen reader support: pressing Enter submits the search, and the button shows whether it is listening.
* Fixed live search plugins not reacting to spoken searches.
* Fixed the search being submitted when nothing was recognized.

### 1.4.2

* Just re-tagged 1.4.1

### 1.4.1

* Improve compatibility with certain search forms.

### 1.4.0

* The search form now auto-submits after finishing speaking.

### 1.3.1

* Removed some unwanted console messages.

### 1.3.0

* Updated for WordPress 5.7 compatibility

### 1.2.1

* Less patience for quicker feedback after speech input
* Pressing enter now submits the form instead of triggering the microphone button

### 1.2.0

* Improve compatibility with themes that initially hide the search forms
* Update browser support info in the readme

### 1.1.0

* Complete rewrite of the plugin
* Improved theme compatibility

### 1.0.1

* Improvement: Better theme compatibility

### 1.0.0

* Initial release

## Upgrade Notice

### 1.5.0

Adds Firefox support, clearer error messages and better compatibility with popular themes and plugins. Requires WordPress 5.7.

### 1.4.2

Improves compatibility with certain search forms.
