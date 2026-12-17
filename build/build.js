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
        { from: "node_modules/@vexflow-fonts/{bravura,gonville,petaluma,leland,academico}/*.woff2",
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
