const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const { VueLoaderPlugin } = require('vue-loader')
const CopyPlugin = require("copy-webpack-plugin");
const BUILD_DIR = __dirname;
const BASE_DIR = path.join(BUILD_DIR, '..');
const RELEASE_DIR = path.join(BASE_DIR, 'release');
const args = process.argv.slice(2);
// monolith (the default): build/smoosic.js and its source map.
// types: also write the declarations in types/.
// vexflow-src: compile VexFlow from a VexFlow checkout's TypeScript (see vexflowFromSource).
// release: types, then monolith, then copy the application to release/ (see copyRelease).
var command = args[0] ?? 'monolith';
console.log(`command is ${command}`);
const { webpack, DefinePlugin } = require('webpack');
function makeConfig({ types = false } = {}) {
  return {
    mode: 'development',
    entry: path.join(BASE_DIR, 'src/application/exports.ts'),
    output: {
      path: BUILD_DIR,
      filename: 'smoosic.js',
      library: 'Smo',
      libraryTarget: 'umd',
      libraryExport: 'default',
      globalObject: 'this'
    },
    resolve: {
      extensions: ['.ts', '.tsx','.js', '.jsx']
    },
    // The source map goes in its own file, smoosic.js.map, which the browser loads only when its
    // developer tools are open.  ('eval-source-map' put every module's map inside smoosic.js,
    // which made it nearly three times as big.)
    devtool: 'source-map',
    externals: {
      jszip: 'JSZip'
    },
    stats: {
      assets: true,
      modules: true,
      loggingDebug: true,
      errorCause: true,
      errorDetails: true,
      colors: true,
      reasons: true,
      usedExports: true
    },
    module: {
        rules: [ {
        test: /(\.ts?$|\.js?$)/,
        include: { or: [
          path.resolve(BASE_DIR, 'src'), path.resolve(BASE_DIR, 'tests')
        ]},
        exclude: [/tools/],
        use: [
          {
          loader: 'ts-loader',
          options: types ? {
            configFile: 'tsconfig-types.json'
          } : {
            configFile: "tsconfig.json",
            appendTsSuffixTo: [/\.vue$/],
          }
        }
         ]
      },  {
            test: /\.vue$/,
            use: ['vue-loader'],
            exclude: /node_modules|types/
          },
        // The vexflow dependency is the vexflow-debug package, whose JavaScript files have source
        // maps with the TypeScript embedded.  Read them so smoosic.js.map maps into VexFlow's source.
        { test: /\.js$/, include: path.resolve(BASE_DIR, 'node_modules', 'vexflow'),
          enforce: 'pre', use: ['source-map-loader'] },
        { test: /\.css$/, use: ['vue-style-loader', 'css-loader']}]
    },
    plugins: [
      new VueLoaderPlugin(),
      new DefinePlugin({
        __VUE_OPTIONS_API__ : true,
        __VUE_PROD_DEVTOOLS__ : true,
        __VUE_PROD_HYDRATION_MISMATCH_DETAILS__ : true
      }),
      new CopyPlugin({
        patterns: [
          { from: "src/styles/", to: "styles/"},
          // VexFlow 5 draws music with fonts.  Serve them ourselves rather than from VexFlow's CDN
          // (specs/053-vexflow-5 research D2).
          { from: "node_modules/@vexflow-fonts/{bravura,gonville,petaluma,leland}/*.woff2",
            to: "styles/fonts/vexflow/[name][ext]" },
          { from: "node_modules/@vexflow-fonts/gonville/LICENCE.txt", to: "styles/fonts/vexflow/gonville-LICENCE.txt" },
          { from: "node_modules/@vexflow-fonts/bravura/LICENSE.txt", to: "styles/fonts/vexflow/OFL-LICENSE.txt" }
        ]
      })
    ]
  };
}
// 'vexflow-src' compiles VexFlow from the TypeScript source in a VexFlow checkout instead of
// using the npm package, which has only compiled JavaScript and no source maps.  The debugger
// then shows VexFlow's TypeScript, and a change in the checkout can be tried before VexFlow
// releases it.  The checkout is ../vex5_smoosic unless VEXFLOW_SRC names another folder.
// Smoosic is still type-checked against the npm package's types, so the checkout should be at
// the commit the npm package was built from, or close to it.
function vexflowFromSource(webpackConfig) {
  const vexflowPath = path.resolve(process.env.VEXFLOW_SRC ?? path.join(BASE_DIR, '..', 'vex5_smoosic'));
  const vexflowEntry = path.join(vexflowPath, 'entry', 'vexflow-core.ts');
  if (!fs.existsSync(vexflowEntry)) {
    console.error(`No VexFlow source at ${vexflowPath}: clone vexflow next to Smoosic or set VEXFLOW_SRC`);
    process.exit(1);
  }
  const git = (args) => {
    try {
      return execSync(`git ${args}`, { cwd: vexflowPath, encoding: 'utf8' }).trim();
    } catch (e) {
      return '';
    }
  };
  const vexflowId = git('rev-parse HEAD');
  const vexflowVersion = JSON.parse(fs.readFileSync(path.join(vexflowPath, 'package.json'), 'utf8')).version;
  console.log(`using VexFlow source at ${vexflowPath} (${vexflowVersion}, ${vexflowId || 'unknown commit'})`);
  if (git('status --porcelain --untracked-files=no -- src entry')) {
    console.log('  the VexFlow checkout has uncommitted changes in src or entry');
  }
  // The npm package records the commit it was built from.
  const npmVersionFile = path.join(BASE_DIR, 'node_modules', 'vexflow', 'build', 'esm', 'src', 'version.js');
  const npmId = fs.existsSync(npmVersionFile)
    ? (fs.readFileSync(npmVersionFile, 'utf8').match(/ID = '([0-9a-f]+)'/) ?? [])[1] : undefined;
  if (npmId && npmId !== vexflowId) {
    console.log(`  the npm package (whose types Smoosic is checked against) was built from ${npmId}`);
  }
  webpackConfig.resolve.alias = { 'vexflow/core$': vexflowEntry };
  webpackConfig.module.rules.push({
    test: /\.ts$/,
    include: [path.join(vexflowPath, 'src'), path.join(vexflowPath, 'entry')],
    use: [{
      loader: 'ts-loader',
      options: {
        // A separate compiler from Smoosic's, using VexFlow's own settings.  VexFlow is
        // type-checked by its own build, so only transpile it here.
        instance: 'vexflow',
        configFile: path.join(vexflowPath, 'tsconfig.json'),
        transpileOnly: true,
        compilerOptions: { sourceMap: true }
      }
    }, {
      loader: path.join(BUILD_DIR, 'vexflowVersionLoader.js'),
      options: { version: vexflowVersion, id: vexflowId, date: new Date().toISOString() }
    }]
  });
  return webpackConfig;
}
// Resolves true if the build has no errors.
function runWebpack(webpackConfig) {
  return new Promise((resolve) => {
    webpack(webpackConfig).run((err, stats) => {
      if (err) {
        console.warn(err);
        resolve(false);
        return;
      }
      console.log(stats.toString({
        colors: true
      }));
      console.log(new Date().toUTCString());
      resolve(!stats.hasErrors());
    });
  });
}
function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}
// release/ is the application on the GitHub site (https://smoosic.github.io/Smoosic/release/html/smoosic.html).
// Copy the build there.  release/styles is replaced, not added to, so files no longer in
// src/styles go.  The other files in release/ (library, favicon and so on) are kept.
function copyRelease() {
  for (const file of ['smoosic.js', 'smoosic.js.map', 'jszip.js']) {
    copyFile(path.join(BUILD_DIR, file), path.join(RELEASE_DIR, file));
  }
  for (const file of fs.readdirSync(path.join(BUILD_DIR, 'html'))) {
    copyFile(path.join(BUILD_DIR, 'html', file), path.join(RELEASE_DIR, 'html', file));
  }
  const releaseStyles = path.join(RELEASE_DIR, 'styles');
  fs.rmSync(releaseStyles, { recursive: true, force: true });
  fs.cpSync(path.join(BASE_DIR, 'src', 'styles'), releaseStyles, { recursive: true });
  // The VexFlow music fonts that the build copied from node_modules.
  fs.cpSync(path.join(BUILD_DIR, 'styles', 'fonts', 'vexflow'), path.join(releaseStyles, 'fonts', 'vexflow'),
    { recursive: true });
  console.log(`copied the build to ${RELEASE_DIR}`);
}
// What 'npm publish' would put in the package (the "files" list in package.json).
function reportPackage() {
  try {
    const pack = JSON.parse(execSync('npm pack --dry-run --json', { cwd: BASE_DIR, encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'] }))[0];
    const mb = (bytes) => (bytes / 1048576).toFixed(1);
    console.log(`npm package ${pack.name}@${pack.version}: ${pack.entryCount} files, ${mb(pack.size)} MB packed, ` +
      `${mb(pack.unpackedSize)} MB unpacked`);
  } catch (e) {
    console.log(`could not list the npm package: ${e.message}`);
  }
}
async function main() {
  let ok;
  if (command === 'release') {
    // The declarations first: that build also writes smoosic.js, without a source map of the
    // TypeScript, so the monolith build that follows replaces it.
    ok = await runWebpack(makeConfig({ types: true })) && await runWebpack(makeConfig());
    if (ok) {
      copyRelease();
      reportPackage();
    } else {
      console.error('The build has errors, so release/ was not changed');
    }
  } else if (command === 'types') {
    console.log('using types file');
    ok = await runWebpack(makeConfig({ types: true }));
  } else if (command === 'vexflow-src') {
    ok = await runWebpack(vexflowFromSource(makeConfig()));
  } else {
    ok = await runWebpack(makeConfig());
  }
  if (!ok) {
    process.exitCode = 1;
  }
}
main();
