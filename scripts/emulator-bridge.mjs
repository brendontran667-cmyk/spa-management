import { createRequire } from 'node:module';
import { spaflowApi } from '../functions/index.js';
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const express=require('express');
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Firestore emulator required');
const app=express();
app.use(express.json());
app.use((req,res)=>spaflowApi(req,res));
app.listen(15001,'127.0.0.1');
