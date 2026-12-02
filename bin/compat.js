#!/usr/bin/env node
/**
 * Runs the compatibility tests in tests/e2e/compat.
 *
 * For each target in tests/e2e/compat/targets.json (or only the ones passed
 * as arguments), this starts a fresh site with only that theme or plugin
 * installed and runs the compatibility spec against it.
 *
 * Usage:
 *   npm run test:compat                  # all targets
 *   npm run test:compat -- astra kadence # some targets
 */

/* eslint-disable no-console */

const { execFileSync, spawnSync } = require( 'node:child_process' );
const {
	existsSync,
	readFileSync,
	rmSync,
	writeFileSync,
} = require( 'node:fs' );
const { join } = require( 'node:path' );

const root = join( __dirname, '..' );
const targets = require( '../tests/e2e/compat/targets.json' );
const overridePath = join( root, '.wp-env.override.json' );

const requested = process.argv.slice( 2 );
const unknown = requested.filter(
	( slug ) => ! targets.some( ( target ) => target.slug === slug )
);

if ( unknown.length ) {
	console.error( `Unknown targets: ${ unknown.join( ', ' ) }` );
	console.error(
		`Available: ${ targets.map( ( { slug } ) => slug ).join( ', ' ) }`
	);
	process.exit( 1 );
}

// Keep any override file a developer already has, and restore it at the end,
// even if the run is interrupted.
const originalOverride = existsSync( overridePath )
	? readFileSync( overridePath )
	: null;

function restoreOverride() {
	if ( originalOverride === null ) {
		rmSync( overridePath, { force: true } );
	} else {
		writeFileSync( overridePath, originalOverride );
	}
}

process.on( 'exit', restoreOverride );
for ( const signal of [ 'SIGINT', 'SIGTERM' ] ) {
	process.on( signal, () => process.exit( 130 ) );
}

const selected = requested.length
	? targets.filter( ( { slug } ) => requested.includes( slug ) )
	: targets;

function npx( args, options = {} ) {
	return spawnSync( 'npx', args, {
		cwd: root,
		stdio: 'inherit',
		...options,
	} );
}

function stopEnvironment() {
	try {
		execFileSync( 'npx', [ 'wp-env', 'stop' ], {
			cwd: root,
			stdio: 'ignore',
		} );
	} catch {
		// Not running.
	}
}

const results = [];

for ( const target of selected ) {
	console.log(
		`\n=== ${ target.name } (${ target.type }: ${ target.slug })\n`
	);

	// The helper plugin prints the active theme's search form via a shortcode.
	const override = {
		plugins: [ '.', './tests/e2e/compat/helper-plugin' ],
	};

	if ( ! target.bundled ) {
		const zip = `https://downloads.wordpress.org/${ target.type }/${ target.slug }.zip`;

		if ( target.type === 'plugin' ) {
			override.plugins.push( zip );
		} else {
			override.themes = [ zip ];
		}
	}

	// PHP 8.2 in WordPress Playground crashes with some larger themes, such as
	// Kadence ("memory access out of bounds"), which newer versions do not.
	override.phpVersion = process.env.COMPAT_PHP_VERSION || '8.3';

	writeFileSync( overridePath, JSON.stringify( override, null, '\t' ) );

	// Start from a fresh site, and drop the login of the previous one.
	stopEnvironment();
	rmSync( join( root, 'artifacts', 'storage-states' ), {
		recursive: true,
		force: true,
	} );

	const start = npx( [ 'wp-env', 'start', '--runtime=playground' ] );

	const passed =
		start.status === 0 &&
		npx(
			[
				'wp-scripts',
				'test-playwright',
				'--config',
				'tests/e2e/compat.config.js',
			],
			{
				env: {
					...process.env,
					COMPAT_TARGET: target.slug,
				},
			}
		).status === 0;

	results.push( { ...target, passed } );
}

stopEnvironment();

console.log( '\nCompatibility results:\n' );
for ( const { name, slug, type, passed } of results ) {
	console.log( `  ${ passed ? '✔' : '✘' } ${ name } (${ type }: ${ slug })` );
}

process.exit( results.every( ( { passed } ) => passed ) ? 0 : 1 );
