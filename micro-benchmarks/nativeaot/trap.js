// macOS-only imports that Avalonia references but never calls in a browser.
const guards = {};
for (const name of ['avn_wakeup_create', 'avn_wakeup_destroy', 'avn_wakeup_set', 'avn_wakeup_wait', 'objc_autoreleasePoolPop', 'objc_autoreleasePoolPush'])
  guards[name] = new Function(`throw Error("unexpected ${name}")`);
addToLibrary(guards);
