import {createFederationPeerHandler} from '../../../../../../lib/organizations/federation-http';
export const runtime='nodejs';export const maxDuration=30;
export const POST=createFederationPeerHandler('consent-check');
