import {audit,rows} from './db.js';

const logs={
 activity:{table:'cms_audit',condition:'log_cleared_at IS NULL'},
 email_delivery:{table:'cms_email_outbox',condition:"log_cleared_at IS NULL AND status IN ('sent','cancelled')"},
};

export async function clearAdminLog(db,user,log){
 const {table,condition}=logs[log];
 const connection=await db.getConnection();
 try{
  await connection.beginTransaction();
  const result=await rows(connection,`UPDATE ${table} SET log_cleared_at=UTC_TIMESTAMP() WHERE ${condition}`);
  if(result.affectedRows)await audit(connection,user,'clear_log',log,result.affectedRows);
  await connection.commit();
 }catch(error){
  await connection.rollback();
  throw error;
 }finally{
  connection.release();
 }
}
