# Contributing to CSS Clamp Generator

Thanks for helping. This page covers building the extension from source, running it and testing it.

## Report a bug or suggest an idea

Open an [issue](https://github.com/m-refine/css-clamp-generator/issues). For a bug, include the `clamp()` value, the file type and your VS Code version.

## Set up

1. Get the code and install the packages:

```sh
git clone https://github.com/m-refine/css-clamp-generator.git
cd css-clamp-generator
npm install
```

2. Open the folder in VS Code and press `F5`. A second window starts with the extension loaded.

3. In the new window, check that it works:

   | Try this | You should see |
   | --- | --- |
   | Click the **CSS Clamp Generator** icon in the activity bar | The generator panel opens |
   | Change the sizes in the panel and click **Insert at cursor** | The value is inserted at the cursor |
   | Put the cursor inside a `clamp()` value | The panel switches to **Edit mode** (**Replace value**) |
   | Change a size and click **Replace value** | The `clamp()` in the file changes |
   | Move the cursor out of the value | The panel goes back to **Insert at cursor** |
   | Hover over a `clamp()` value | SIZE and WIDTH with their MIN and MAX |

## Run the tests

```sh
npm run test:unit
```

```sh
npm test
```

`npm run test:unit` runs the unit tests in Node. `npm test` runs all tests inside VS Code, including the commands and the hover.

## Install your build

To use the latest code in your everyday VS Code, without the `F5` window:

1. Get the latest code and the packages:

```sh
git pull
npm install
```

2. Build the package:

```sh
npx @vscode/vsce package -o css-clamp-generator.vsix
```

3. Install it:

```sh
code --install-extension css-clamp-generator.vsix
```

4. Reload VS Code (**Developer: Reload Window**).

To update, repeat steps 1 to 3. To go back to the released version, uninstall **CSS Clamp Generator** in the Extensions view and install it again from the Marketplace.

## Send a pull request

1. Create a branch from `main`.
2. Make your change and run both test suites.
3. Add a line to [CHANGELOG.md](CHANGELOG.md) for changes users will notice.
4. Open a pull request that says what changed and how you checked it.

By sending a pull request, you agree that your contribution is licensed under the [Mozilla Public License 2.0](LICENSE), like the rest of the project.

## Publish a release

Maintainers only. Publishing a GitHub release runs [`publish.yml`](.github/workflows/publish.yml), which publishes the extension to the VS Code Marketplace and to Open VSX. You can also run it from the **Actions** tab.

Both registries use Trusted Publishing: the workflow signs in with a short-lived GitHub OIDC token, so the repository stores no access tokens. Each registry trusts this one workflow, set up once:

- **VS Code Marketplace**: in the publisher's **Trusted Publishing** settings, add owner `m-refine`, repository `css-clamp-generator`, workflow `publish.yml`.
- **Open VSX**: in **Settings → Trusted Publishers** for the `m-refine` namespace, add the same owner, repository and workflow.
