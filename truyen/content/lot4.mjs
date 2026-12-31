import {curated} from './curated.mjs';
import aesop from './lot4-ngu-ngon.mjs';
import viet from './lot4-viet.mjs';
import tuTe from './lot4-tu-te.mjs';

export default curated('lot4', {viet, aesop, tuTe, localAesop: true});
