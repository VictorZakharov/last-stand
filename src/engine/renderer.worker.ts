// Shared Vite entry for Bulwark's mesh and display workers. Only the selected device is initialized.
import * as gpu from './pkg/bulwark.js';
import * as gl from './pkg-webgl/bulwark-webgl.js';

const [backend, kind] = self.name.split('-');
gpu.serveBrowser(backend === 'gl' ? gl : gpu, backend === 'gl', kind);
