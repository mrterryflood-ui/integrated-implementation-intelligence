import {assemble,getMember} from "./council-assembly";
import {councilBrief} from "./council";
import {publicLensName} from "./council-lens-profiles";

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
 if(roster.errors.length)throw new Error(roster.errors.map(message=>message
  .replace("selected people","selected perspectives")
  .replace("cannot contain anyone on the primary council","cannot repeat a primary perspective")
  .replace("Choose people or switch","Choose perspectives or switch")).join(" "));
 const red=challenge?roster.red:[];
 const depth=["Quick","Standard","Deep","Research"].find(v=>v===options.depth)||"Standard";
 const framing={
  depth, perspectives:roster.primary.map(m=>m.lens), challengePerspectives:red.map(m=>m.lens)
 };
 // Project display labels only after ranking; internal IDs, anchors and model framing stay intact.
 const displayMember=(member:typeof roster.primary[number])=>({...member,name:publicLensName(member.id,member.domain)});
 const report={...councilBrief(prompt,roster.primary.map(displayMember),red.map(displayMember)),
  assurance:"This is an educational perspective selection. Historical or contemporary references do not participate or endorse it. No independent AI model execution or verified consensus has occurred.",
  selection:{primaryMode,redMode,reasons:roster.reasons,
   ancientPair:primaryMode==="solo"?"A single educational perspective was selected; the default paired references were not added.":"Critical inquiry and mathematical reasoning are included by default as educational references. No historical person is participating.",
   focusGroups:roster.focusGroups}};
 return {report,framing};
}
