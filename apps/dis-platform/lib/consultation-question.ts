import type {Intake} from './consultation';
import {publicInquiryCapacity} from './public-inquiry';
/** Keep the mission prefix for the ecosystem context guard; preserve local scope for public-source routing. */
export function consultationCouncilQuestion(intake:Intake,depth:unknown='Standard'):string{
 const question=[intake.mission,intake.geography?'Geography: '+intake.geography:'',intake.audience,intake.organization,intake.stage,intake.alternatives,intake.traction,intake.desiredOutcome].filter(Boolean).join('\n');
 const maximum=publicInquiryCapacity(depth).questionCharacters;
 if(question.length>maximum)throw Error('The council question exceeds '+maximum.toLocaleString('en-US')+' characters for this depth. Shorten the consultation context; no geography or evidence was silently discarded.');
 return question;
}
