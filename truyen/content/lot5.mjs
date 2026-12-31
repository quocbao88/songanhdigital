import {curated} from './curated.mjs';
import aesop from './lot5-ngu-ngon.mjs';
import viet from './lot5-viet.mjs';
import tuTe from './lot5-tu-te.mjs';

export default curated('lot5', {viet, aesop, tuTe, localAesop: true});
