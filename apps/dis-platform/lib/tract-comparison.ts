export const barriers=[
 ['Households without a vehicle','Offer a phone appointment or transportation coordination'],
 ['People below 150% of the poverty level','Offer a benefits check and application assistance'],
 ['Unemployment rate','Offer a direct introduction to a workforce navigator'],
 ['Uninsured people · civilian noninstitutionalized population','Offer enrollment assistance'],
 ['Disability · civilian noninstitutionalized population','Offer accessible scheduling and ask about accommodation preferences'],
 ['Occupied homes with more people than rooms','Offer a housing navigator appointment'],
] as const;
export function comparison(inputs:string[]){
 if(inputs.length!==10||inputs.some((v,i)=>!/^\d+(\.\d{1,2})?$/.test(v)||Number(v)>1e9||(i<8&&!Number.isInteger(Number(v)))))return null;
 const [a,b,c,d,e,f,g,h,cost,benefit]=inputs.map(Number);
 if(!a||!c||!e||!g||b>a||d>c||f>e||h>g)return null;
 const delta=d/c-b/a-(h/g-f/e),extra=c*delta;
 return {points:delta*100,extra,per:extra>0?cost/extra:null,roi:cost>0?(extra*benefit-cost)*100/cost:null};
}
