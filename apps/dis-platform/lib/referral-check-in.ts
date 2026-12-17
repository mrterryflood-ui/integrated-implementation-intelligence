// This account owner's report never changes the signed transfer or closes a task.
export const EXPERIENCE={
 waiting:'Still waiting for a reply',
 scheduled:'Appointment scheduled',
 blocked:'Could not access the service',
 received_open:'Received service, still need help',
 received_met:'Received service, need met',
} as const;
export type Experience=keyof typeof EXPERIENCE;
export const checkSchema='dis.private-referral-check.v1';
