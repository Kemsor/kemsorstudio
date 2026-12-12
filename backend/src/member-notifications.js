import {rows} from './db.js';

export async function notifyMember(connection,accountId,title,message,href,{enquiryId=null,castingApplicationId=null,filmdeskSubmissionId=null,shortlistedById=null}={}){
 if(!accountId)return;
 await rows(connection,`INSERT INTO member_notifications(account_id,title,message,href,enquiry_id,casting_application_id,filmdesk_submission_id,shortlisted_by_id)
  VALUES(?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=id`,
  [accountId,title,message,href,enquiryId,castingApplicationId,filmdeskSubmissionId,shortlistedById]);
}
