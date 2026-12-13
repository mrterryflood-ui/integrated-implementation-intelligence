import {Pool} from 'pg';
import {approvedDatabaseUrl} from '../lib/database-policy';
import {processDocumentScan} from '../lib/organizations/document-scan-worker';

// Operator invocation only. No automatic scheduling or infrastructure creation.
// Keep this separate credential out of the web app; it cannot approve contributions.
async function main(){
 if(process.argv.slice(2).join(' ')!=='--once')throw Error('Use --once to process at most one explicitly queued private original.');
 const connectionString=process.env.DIS_DOCUMENT_SCAN_DATABASE_URL;
 if(!connectionString)throw Error('A separately provisioned DIS_DOCUMENT_SCAN_DATABASE_URL is required.');
 const pool=new Pool({connectionString:approvedDatabaseUrl(connectionString),max:1,connectionTimeoutMillis:8000,idleTimeoutMillis:1000});
 try{const client=await pool.connect();try{await client.query('SET ROLE dis_document_scanner');process.stdout.write(JSON.stringify(await processDocumentScan(client))+'\n');}finally{client.release();}}finally{await pool.end();}
}
main().catch(()=>{process.stderr.write('Document scan worker failed. No successful scan is asserted; inspect private operator logs and queued status.\n');process.exitCode=1;});
