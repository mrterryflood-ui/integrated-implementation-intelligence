import {assemble,getMember} from "./council-assembly";
import {councilBrief} from "./council";

type Options = Record<string,unknown>;
export function publicCouncilSelection(prompt:string,options:Options){
 const custom=options.selectionMode==="custom";
 const challenge=options.challengeEnabled!==false;
 const primaryMode=custom?(options.primaryMode==="solo"?"solo":"manual"):"auto";
 const redMode=custom&&challenge&&options.redMode==="manual"?"manual":"auto";
 const ids=(value:unknown):string[]=>Array.isArray(value)?value.filter((v):v is string=>typeof v==="string"):[];
 const selected=custom?ids(options.selected):[];
 const redSelected=redMode==="manual"?ids(options.redSelected):[];
 if([...selected,...redSelected].some(id=>!getMember(id)))throw new Error("Choose a listed Council perspective.");
 const roster=assemble({prompt,primaryMode,redMode,selected,redSelected,count:Number(options.count),redCount:Number(options.redCount),focusGroups:options.focusGroups});
 if(roster.errors.length)throw new Error(roster.errors.join(" "));
 const red=challenge?roster.red:[];
 const depth=["Quick","Standard","Deep","Research"].find(v=>v===options.depth)||"Standard";
 const framing={
  depth, perspectives:roster.primary.map(m=>m.lens), challengePerspectives:red.map(m=>m.lens)
 };
 const report={...councilBrief(prompt,roster.primary,red),selection:{primaryMode,redMode,reasons:roster.reasons,ancientPair:roster.ancientPair,focusGroups:roster.focusGroups}};
 return {report,framing};
}
