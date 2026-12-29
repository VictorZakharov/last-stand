import init, { SkinBatch, pack_mesh } from '../../pkg-webgl/bulwark-webgl';
import { listen } from './skinWork';
listen(init, SkinBatch, pack_mesh);
