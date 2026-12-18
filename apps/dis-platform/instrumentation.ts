// Server startup diagnostic only. Do not block public directories on gateway availability.
export async function register(){
  if(process.env.NEXT_RUNTIME!=='nodejs'||!process.env.RAILWAY_SERVICE_ID||
     process.env.DIS_AI_TRANSPORT!=='openrouter')return;
  const {gatewayReadiness}=await import('./lib/gateway-readiness');
  void gatewayReadiness(process.env,fetch,allowance=>console.info('PanoramaFreeModelAllowance',JSON.stringify(allowance))).then(state=>console.info('PanoramaGatewayReadiness',state));
}
