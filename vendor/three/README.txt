Three.js 0.188.0 (MIT licence, see LICENSE), from the official npm package "three".
Stored with the site so the security policy can stay "scripts from this site only".
three.module.js, three.core.js and meshopt_decoder.module.js are unchanged. GLTFLoader.js, BufferGeometryUtils.js and SkeletonUtils.js
have only their import lines changed (from 'three' to './three.module.js'), because the site has no build step.
