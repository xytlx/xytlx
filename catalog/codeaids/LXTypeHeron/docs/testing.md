# Reproduce 0.1.0

Use Node.js 22+ and Python 3.10+ in the source root. Obtain [the TypeScript 6.0.3 npm archive](https://registry.npmjs.org/typescript/-/typescript-6.0.3.tgz) as typescript-6.0.3.tgz outside the checkout. The build checks its pinned SHA-512 before reading any entries. No npm install, lifecycle scripts or Marketplace tools are required.

```sh
python -B tools/build.py ../typescript-6.0.3.tgz --prepare
node --test --test-concurrency=1 test/panel.test.js test/project.test.js test/state.test.js
python -B tools/build.py ../typescript-6.0.3.tgz --out ../LXTypeHeron.vsix
```

Preparation creates the ignored vendor directory. Packaging always reads the verified archive directly and omits the CLI. The verified package hash is in the release checksum file. Compression library versions can change ZIP bytes across environments.

## Automated cases

- Each compiler test uses a fresh synthetic directory. Compare all 320 diagnostic strings and locations from changing an in-memory shared signature to a separate invocation of the pinned tsc CLI with the same change on disk. The project includes a third-party plugin canary, a decoy compiler, inherited settings and an excluded invalid file.
- Check three referenced configs without build products. A dirty library export must invalidate a consumer. Missing, circular and malformed configs must prevent clean comparisons. Cancellation must settle the running worker and later replies cannot replace newer results.
- Check inserted lines, multiple occurrences, exact survivors, changed file paths, empty lists, language fallback, unavailable preference storage, package capabilities and both sets of UI strings.

## Desktop walkthrough

Use a new user data directory and extensions directory, or a disposable VS Code profile. Install the VSIX. Use only your own trusted test folder. To isolate results, disable the bundled TypeScript language features in that profile. Do not run tasks, install dependencies or enable project-provided TypeScript.

1. Create a tsconfig.json with strict mode, target ES2022, skipLibCheck, types set to an empty array and include set to src. In src/rates.ts export a function named quote accepting a string and a number. Create three modules calling it with string IDs. Add three independent type errors in other files. Add 306 separate modules exporting valid numbers for 313 source files in total.
2. Run LXTypeHeron. Check English, three current errors, cancel and retry. Save the baseline. Change quote to accept a numeric ID. Insert two lines above one unrelated error and fix another. Check again. Expect three new, two existing and one resolved. Confirm the old row shows a historical location. Recheck after any external file changes, especially when file watching is excluded.
3. Filter by path, collapse a group and switch languages twice. Verify the filter and group state. From a new issue press Ctrl+Enter and confirm the exact argument is selected in the adjacent editor. Open a second result and verify the same group is reused. Introduce an unsaved fourth error in a caller. Confirm that rechecking counts the unsaved document without modifying it.
4. Change the configuration to invalid JSON. Check that the incomplete result blocks updating the baseline. Restore it and retry. Cancel a baseline replacement or removal and verify that the original still applies. Select Simplified Chinese, close the panel, restart with the same profile and folder and check that the language and baseline persist.
5. Verify light and dark desktop themes, long messages, no matches, and a clean project. A clean project can serve as an empty baseline. External compiler messages remain in their original form.

Windows 11 and VS Code 1.151.1 were used for the installed-extension checks. Other operating systems and older host versions have not been verified.
