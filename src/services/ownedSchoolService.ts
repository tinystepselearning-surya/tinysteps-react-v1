import callFunction from '../lib/callFunctions';

export type OwnedSchoolMode = 'admin' | 'head';
export interface OwnedSchoolCentreSummary {
  organisationId: string;
  name: string;
  centreCode: string;
  status: 'active' | 'paused' | 'archived';
  operatingModel: 'owned';
}
export async function listOwnedSchoolCentres(mode: OwnedSchoolMode): Promise<OwnedSchoolCentreSummary[]> {
  const response = await callFunction<{centres: OwnedSchoolCentreSummary[]}, {mode: OwnedSchoolMode}>('ownedSchoolListCentres', {mode});
  if (!Array.isArray(response.centres)) throw new Error('Invalid school directory response');
  return response.centres;
}
