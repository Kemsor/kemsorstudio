import express from '../node_modules/express/index.js';
import {fileURLToPath} from 'node:url';
const app=express();
app.use(express.static(fileURLToPath(new URL('.',import.meta.url)),{dotfiles:'deny'}));
const port=Number(process.env.PORT||3011);
app.listen(port,'127.0.0.1',()=>console.log(`Kemsor homepage: http://127.0.0.1:${port}`));
