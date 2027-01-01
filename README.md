# libWPKG.js - JavaScript library

Small library for work with WPKG XML configuration files.

## Runtime and version

This development version is 0.0.4. The local Git tag 0.0.3 still contains
package version 0.0.2; the version bump does not create or alter any tag and
does not publish to npm. Supported Node.js release lines are 22, 24 and 26.

The CommonJS entry point exports `hosts`, `profiles` and `packages` as
stateful singleton objects. `packages` is now exported as documented; direct
imports of `src/Packages` still work. `import(filename)` is synchronous,
appends records and returns the same object. `get()` returns the live array;
`get(id)` returns the single matching record, an array for multiple matches,
or an empty array if none match. `set(item)` appends the supplied item.
Records retain the historical array-backed format, including checks, commands
and exits. In particular, an exit's `code` attribute is exposed as `cmd`.
To clear an instance, callers can use `instance.get().length = 0`.

## XML input

Imports accept regular UTF-8 files of at most 4 MiB, with a maximum nesting
depth of 64 elements and 100,000 elements. The strict XML parser rejects
malformed XML, invalid UTF-8, non-UTF-8 declarations, DTDs and custom
entities. Standard XML entities are supported. These restrictions intentionally
reject some inputs accepted by older versions. Read and parsing errors are
thrown synchronously before records are appended. The library does not execute
commands contained in XML; applications must treat their content as untrusted.

## Development checks

```sh
npm ci
npm test
npm audit --audit-level=moderate
npm run mutation
```

CI runs the tests and dependency audit on Node 22, 24 and 26. Stryker mutates
the entry point and every source file without coverage-based filtering, runs at
most two workers and requires a mutation score of at least 75%. Its temporary
files and HTML report are stored under `.git`. The dev-only minimatch override
is needed to avoid vulnerabilities in Stryker's declared version range; it
should be revisited when Stryker updates that dependency.

    npm install --save libwpkg

## Small how to

More examples here.

```js
// Enable WPKG module
let wpkg = require("libwpkg");
```

### Hosts

Example of Hosts XML file is [here](extra/hosts.xml).

How to import and work with `Hosts` object:

```js
// Import XML file
wpkg.hosts.import(__dirname + '/extra/hosts.xml');

// Get all hosts
let hosts_all = wpkg.hosts.get();
console.log(hosts_all);

// Get single host by hostname
let host_single = wpkg.hosts.get('host2');
console.log(host_single);
```

### Profiles

Example of Profiles XML file is [here](extra/profiles.xml).

How to import and work with `Profiles` object:

```js
wpkg.profiles.import(__dirname + '/extra/profiles.xml');

let profiles_all = wpkg.profiles.get();
console.log(profiles_all);

let profile_single = wpkg.profiles.get('profile3');
console.log(profile_single);
```

### Packages

Example of Profiles XML file is [here](extra/packages.xml).

How to import and work with `Packages` object:

```js
wpkg.packages.import(__dirname + '/extra/packages.xml');

let packages_all = wpkg.packages.get();
console.log(packages_all);

let package_single = wpkg.packages.get('wpkg');
console.log(package_single);

// Show packages commands
console.log(package_single.commands);
for (let command of package_single.commands) {
    // Show single command
    console.log(command);
}
```

# Get Support!

* [Discord](https://discord.gg/vRjVfHK) - Join us on Discord.
* [GitHub Issues](https://github.com/wpkg/libwpkg.js/issues) - Got issues? Please tell us!

# Some links

* Main the WPKG website - https://wpkg.org/
* WPKG documentation page - https://wpkg.org/Documentation
* Article on Wikipedia - https://en.wikipedia.org/wiki/WPKG_(software)