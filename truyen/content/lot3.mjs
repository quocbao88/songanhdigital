import {curated} from './curated.mjs';
import aesop from './lot3-ngu-ngon.mjs';
import viet from './lot3-viet.mjs';
import tuTe from './lot3-tu-te.mjs';

export default curated('lot3', {viet, aesop, tuTe, localAesop: true});
