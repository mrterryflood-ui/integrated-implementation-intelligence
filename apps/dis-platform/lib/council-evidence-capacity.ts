/** Depth controls a disclosed bounded evidence selection. Provider context and
 * cost checks remain separate; larger selection never implies stronger proof. */
export const MAX_COUNCIL_QUESTION_CHARACTERS=10000;
/** The maximum admitted Research register: 48 platform records + 24 scholarly records. */
export const MAX_COUNCIL_SOURCE_RECORDS=72;
export function councilEvidenceCapacity(depth:unknown){
 switch(depth){
  case 'Research':return {platformRecords:48,scholarlyRecords:24,totalCharacters:96000,perRecordCharacters:12000,coverageStates:256,outputTokens:6000};
  case 'Deep':return {platformRecords:24,scholarlyRecords:12,totalCharacters:48000,perRecordCharacters:8000,coverageStates:128,outputTokens:4000};
  case 'Quick':return {platformRecords:12,scholarlyRecords:6,totalCharacters:24000,perRecordCharacters:6000,coverageStates:64,outputTokens:1000};
  default:return {platformRecords:12,scholarlyRecords:6,totalCharacters:24000,perRecordCharacters:6000,coverageStates:64,outputTokens:2000};
 }
}
