fetch('https://chaquo.com/maven/com/chaquo/python/gradle/')
  .then(r => r.text())
  .then(t => {
    const matches = [...t.matchAll(/href="([^"]+)"/g)];
    console.log(matches.map(m => m[1]).filter(s => !s.startsWith('.')));
  });
