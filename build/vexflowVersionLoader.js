// Webpack loader for the 'vexflow-src' build (see build.js).  VexFlow's src/version.ts holds
// placeholders that VexFlow's own build fills in; fill them in the same way.
module.exports = function vexflowVersionLoader(source) {
  const { version, id, date } = this.getOptions();
  return source
    .replace(/__VF_VERSION__/g, version)
    .replace(/__VF_GIT_COMMIT_ID__/g, id)
    .replace(/__VF_BUILD_DATE__/g, date);
};
