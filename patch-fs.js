const fs = require('fs');

// 1. Always keep the JS-level path translation active for Codegen and package crawlers
const originalRealpathSync = fs.realpathSync;
fs.realpathSync = function(p, options) {
  let res = originalRealpathSync.call(this, p, options);
  if (typeof res === 'string') {
    res = res.replace(/C:\\Users\\Administrator\\pocketpal-ai/gi, 'P:');
    res = res.replace(/C:\/Users\/Administrator\/pocketpal-ai/gi, 'P:');
  }
  return res;
};

const originalRealpath = fs.realpath;
fs.realpath = function(p, options, callback) {
  if (typeof options === 'function') {
    callback = options;
    options = undefined;
  }
  return originalRealpath.call(this, p, options, (err, resolvedPath) => {
    if (err) return callback(err);
    if (typeof resolvedPath === 'string') {
      resolvedPath = resolvedPath.replace(/C:\\Users\\Administrator\\pocketpal-ai/gi, 'P:');
      resolvedPath = resolvedPath.replace(/C:\/Users\/Administrator\/pocketpal-ai/gi, 'P:');
    }
    callback(null, resolvedPath);
  });
};

if (fs.realpathSync.native) {
  const originalRealpathSyncNative = fs.realpathSync.native;
  fs.realpathSync.native = function(p, options) {
    let res = originalRealpathSyncNative.call(this, p, options);
    if (typeof res === 'string') {
      res = res.replace(/C:\\Users\\Administrator\\pocketpal-ai/gi, 'P:');
      res = res.replace(/C:\/Users\/Administrator\/pocketpal-ai/gi, 'P:');
    }
    return res;
  };
}

if (fs.realpath.native) {
  const originalRealpathNative = fs.realpath.native;
  fs.realpath.native = function(p, options, callback) {
    if (typeof options === 'function') {
      callback = options;
      options = undefined;
    }
    return originalRealpathNative.call(this, p, options, (err, resolvedPath) => {
      if (err) return callback(err);
      if (typeof resolvedPath === 'string') {
        resolvedPath = resolvedPath.replace(/C:\\Users\\Administrator\\pocketpal-ai/gi, 'P:');
        resolvedPath = resolvedPath.replace(/C:\/Users\/Administrator\/pocketpal-ai/gi, 'P:');
      }
      callback(null, resolvedPath);
    });
  };
}

// 2. Only override process.cwd() to C:\ during the Metro 'bundle' command
if (process.argv.includes('bundle')) {
  process.cwd = () => 'C:\\Users\\Administrator\\pocketpal-ai';
}
