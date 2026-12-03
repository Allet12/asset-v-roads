/* Server-backed assessor identity for every road observation.
 * A self-entered name in payload is NOT proof of who signed in.
 * The API derives captured_by from the authenticated session and resolves
 * captured_by_name only from the matching institution's users table.
 */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const identifier=value=>typeof value==='string'&&UUID.test(value.trim())?value.trim():null;
const label=value=>typeof value==='string'&&value.trim()?value.trim().slice(0,160):null;
export function assessmentAttribution(record){
 const assessorUserId=identifier(record?.captured_by);
 const assessorName=assessorUserId?label(record?.captured_by_name):null;
 return {
  assessmentReference:identifier(record?.id)||null,
  assessorUserId,
  assessorName,
  assessorDisplay:assessorName|| (assessorUserId?'Account name unavailable — see assessor ID':'Assessor identity not recorded'),
  capturedAt:label(record?.captured_at),
  savedAt:label(record?.created_at)
 };
}
