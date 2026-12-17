/** Organization scope is self-declared, not a grant of authority or verification. */
export const ENTITY_ECHELONS=[
 ['local','Neighborhood or community organization','Describe the people and area you serve.'],
 ['municipal','Municipal / city','Identify the city, departments and public services in scope.'],
 ['county','County / regional','Identify the counties or region and participating jurisdictions.'],
 ['state','State / territorial','Identify the state or territory and relevant agencies.'],
 ['tribal','Tribal government','Identify the sovereign nation and approved scope; no authority is presumed.'],
 ['federal','Federal / national','Identify the agency or program and nationally authorized scope.'],
 ['cross-sector','Multi-jurisdiction / cross-sector','Identify the participating entities and geographic scope.'],
] as const;
export const ENTITY_TYPES=[
 ['government','Government or public agency'],['nonprofit','Nonprofit / community provider'],['health','Health or social care organization'],['education','School / university / research'],['business','Business / employer'],['funder','Funder / foundation'],['coalition','Coalition / network'],['other','Other organization'],
] as const;
export function entityOnboarding(value:unknown){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const v=value as Record<string,unknown>,type=ENTITY_TYPES.find(x=>x[0]===v.type),echelon=ENTITY_ECHELONS.find(x=>x[0]===v.echelon);
 const jurisdiction=typeof v.jurisdiction==='string'?v.jurisdiction.trim():'',purpose=typeof v.purpose==='string'?v.purpose.trim():'';
 if(!type||!echelon||!jurisdiction||jurisdiction.length>160||!purpose||purpose.length>500)return null;
 return {type:type[0],typeLabel:type[1],echelon:echelon[0],echelonLabel:echelon[1],jurisdiction,purpose,authorityStatus:'SELF_DECLARED_UNVERIFIED' as const};
}
