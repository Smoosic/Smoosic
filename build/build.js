const path = require('path');
const { VueLoaderPlugin } = require('vue-loader')
const CopyPlugin = require("copy-webpack-plugin");
const BUILD_DIR = __dirname;
const BASE_DIR = path.join(BUILD_DIR, '..');
const args = process.argv.slice(2);
var command = args[0] ?? 'monolith';
console.log(`command is ${command}`);
const { webpack, DefinePlugin } = require('webpack');
const webpackConfig = {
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
  devtool: 'eval-source-map',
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
        options: {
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
if (command === 'types') {
  console.log('using types file');
  webpackConfig.module.rules[0].use[0].options = {
    configFile: 'tsconfig-types.json'
  };
}
// 'vexflow-src' compiles VexFlow from the TypeScript source in a VexFlow checkout instead of
// using the npm package, which has only compiled JavaScript and no source maps.  The debugger
// then shows VexFlow's TypeScript, and a change in the checkout can be tried before VexFlow
// releases it.  The checkout is ../vex5_smoosic unless VEXFLOW_SRC names another folder.
// Smoosic is still type-checked against the npm package's types, so the checkout should be at
// the commit the npm package was built from, or close to it.
if (command === 'vexflow-src') {
  const { execSync } = require('child_process');
  const fs = require('fs');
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
}
const compiler = webpack(webpackConfig);
compiler.run((err, stats) => {
  if (err) {
    console.warn(err);
  }
  console.log(stats.toString({
    colors: true
  }));
  console.log(new Date().toUTCString());
});
/* require('child_process').exec('node ./node_modules/webpack-cli/bin/cli.js', (error, stdout, stderr) => {
  console.log(`${stdout}`);
  console.log(new Date().toUTCString());
});  */
