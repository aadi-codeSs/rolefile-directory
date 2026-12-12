import {refresh,Upstream} from '../server/index.ts'
try{ console.log(await refresh()) }
catch(error){ console.error('Rolefile index failed. Check your development project, migration and server keys.',error instanceof Upstream?error.status:'connection');process.exitCode=1 }
