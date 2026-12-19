import {inspectCloud} from './cloud-checks.mjs';
const origin=process.argv.slice(2).find(value=>!value.startsWith('--'));
if(!origin){console.error('Usage: node scripts/check-cloud.mjs https://your-api-host [--allow-local]\nRead-only. Optional private DAARI_SMOKE_ACCESS_TOKEN checks a staging backup.');process.exit(1)}
const report=await inspectCloud(origin,{accessToken:process.env.DAARI_SMOKE_ACCESS_TOKEN||'',allowLocal:process.argv.includes('--allow-local')});
console.log(JSON.stringify(report,null,2));process.exitCode=report.ready?0:1;
