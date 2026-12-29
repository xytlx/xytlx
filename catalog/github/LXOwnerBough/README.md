# LXOwnerBough

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Preview who owns each changed file, trace the matching CODEOWNERS lines and find gaps before opening a pull request. The app runs offline in one HTML file.

[Read in Simplified Chinese](README.zh-CN.md) · [Testing and rebuild instructions](docs/testing.md) · [License](LICENSE)

![English preview with a changed-file tree and the rule that sets the owners](docs/preview.png)

## Open the app

1. Save **LXOwnerBough.html** from the release assets. Keep the .html suffix. The source ZIP is only needed to inspect or rebuild the app.
2. Double-click the file. If your system opens an editor, use **Open with** and choose a recent desktop browser such as Edge or Chrome. No installation, account or local server is required.
3. Start with the built-in example. In **Unowned**, select `schema.ts` to see an explicit reset on line 5. Select `notes.txt` to see a file with no match.

English is the default. The top bar switches between English and Simplified Chinese. The app keeps your current work when switching. A browser that blocks local storage will forget the choice when the page closes.

## Check your own changes

1. Select **Edit inputs**. Choose **Open file** or paste one CODEOWNERS file. For a pull request, take the first file present on the **base branch** in this order — `.github/CODEOWNERS`, `CODEOWNERS`, `docs/CODEOWNERS`. Check the upstream base when working from a fork.
2. Replace the example paths. Paste raw repository-relative paths, one per line, or select several UTF-8 lists together with **Open lists**. Use forward slashes, preserve case and omit quotes. Each import replaces its field. **Cancel** restores the previous preview.
3. Choose **Preview owners**. Search for a path or owner and select a file. The tree groups folders within the current page. The inspector shows matching or possible lines in source order and highlights the final one. Select **Unknown** for paths that need manual review.
4. **Export JSON** saves every input row in order, even with a filter applied. It includes owners, relevant line numbers, rule patterns and diagnostics. Review names and paths before sharing.

## How to read the results

- The last matching rule wins. Put multiple owners on one line. A matching pattern with no owners overrides earlier owners. Both resets and unmatched files appear under **Unowned**.
- A leading slash anchors a rule to the repository root. A directory suffix covers descendants. `*` stays inside a path segment, `?` represents a single character for ASCII input and `**` can span directories. Escape a space in a pattern with a backslash. Leave the space unchanged in a changed path.
- Unsupported negation, bracket expressions and escaped initial hashes are skipped with diagnostics. Uncertain escapes, owner tokens, ambiguous Unicode wildcards and malformed paths can produce **Unknown**. An unscoped ambiguous rule can affect all earlier matches. A later definite rule takes precedence.
- Use UTF-8. The local caps are 2,999,999 bytes for rules and 4,000,000 bytes or 10,000 entries for paths. Empty path lines are ignored and duplicate inputs are preserved. Large rule sets and expensive comparisons can require smaller batches. The inspector shows nearby source lines and up to eight recent matches. JSON includes the full line trace.

This is a local approximation of the [documented CODEOWNERS behavior](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners). The app cannot check the selected branch, identity, team visibility, write permissions or review policy. It never reads a repository online, assigns anyone or sends review requests.

## Privacy and removal

Only the explicit language preference is stored by the app. Inputs stay in the open page. Closing or reloading discards the preview. Exports are ordinary files in your download location. To remove the app, delete the HTML. To change versions, open a different saved copy and load your inputs again.

Version 0.1.1 · [Release notes](docs/release.md) · [Provenance](RIGHTS.md) · MIT
