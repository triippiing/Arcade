# three.js 0.186.1 (vendored)

three.js r186, version 0.186.1 from npm, MIT licence (see `LICENSE`, copyright
Three.js Authors). The page loads it through the import map in `index.html`
(`"three": "./assets/vendor/three/three.module.min.js"`). It is never loaded
from a CDN.

0.186.x stopped shipping `.min.js` builds, so the two files here were minified
once from the upstream `build/three.core.js` and `build/three.module.js` with
a pinned esbuild. The licence banner is kept inline.

Commands used (from this folder, after `npm pack three@0.186.1` and copying
`package/build/three.core.js`, `package/build/three.module.js` and
`package/LICENSE` here):

```sh
sed -i '' "s|from './three.core.js'|from './three.core.min.js'|g" three.module.js
npx -y esbuild@0.25.11 three.core.js --minify --format=esm --legal-comments=inline --outfile=three.core.min.js
npx -y esbuild@0.25.11 three.module.js --minify --format=esm --legal-comments=inline --outfile=three.module.min.js
rm three.core.js three.module.js
```

`three.module.min.js` imports only `./three.core.min.js`.
