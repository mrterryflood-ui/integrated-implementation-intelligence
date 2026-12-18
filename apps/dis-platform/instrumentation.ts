// Server startup diagnostic only. Do not block public directories on gateway availability.
export async function register(){
  if(process.env.NEXT_RUNTIME!=='nodejs'||!process.env.RAILWAY_SERVICE_ID||
     process.env.DIS_AI_TRANSPORT!=='openrouter')return;
  const {gatewayReadiness}=await import('./lib/gateway-readiness');
  void gatewayReadiness(process.env,fetch,allowance=>console.info('PanoramaFreeModelAllowance',JSON.stringify(allowance))).then(state=>console.info('PanoramaGatewayReadiness',state));
  // Paid answers use the main key, which has its own limit. Report it separately.
  if(process.env.OPENROUTER_API_KEY)void gatewayReadiness({...process.env,WRAPAROUND_OPENROUTER_API_KEY:undefined},fetch,allowance=>console.info('PanoramaPaidKeyAllowance',JSON.stringify(allowance))).then(state=>console.info('PanoramaPaidKeyReadiness',state));
}
