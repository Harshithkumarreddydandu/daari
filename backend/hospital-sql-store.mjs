export function createSQLHospitalStore(db){
 if(!db)return null;
 const unpack=row=>row?{id:row.id,tokenHash:row.token_hash,partnerId:row.partner_id,status:row.status,createdAt:row.created_at,updatedAt:row.updated_at,expiresAt:row.expires_at,receiptId:row.receipt_id,message:row.message}:null;
 return {
  async create(r){await db.prepare('INSERT INTO hospital_alert_requests (id,token_hash,partner_id,status,created_at,updated_at,expires_at,receipt_id,message) VALUES (?,?,?,?,?,?,?,?,?)').bind(r.id,r.tokenHash,r.partnerId,r.status,r.createdAt,r.updatedAt,r.expiresAt,r.receiptId,r.message).run()},
  async get(id){return unpack(await db.prepare('SELECT * FROM hospital_alert_requests WHERE id=?').bind(id).first())},
  async claim(id,now){const r=await db.prepare("UPDATE hospital_alert_requests SET status='sending',updated_at=? WHERE id=? AND status='ready' RETURNING id").bind(now,id).first();return !!r},
  async finish(id,r){await db.prepare('UPDATE hospital_alert_requests SET status=?,receipt_id=?,message=?,updated_at=? WHERE id=?').bind(r.status,r.receiptId,r.message,r.updatedAt,id).run()},
  async cleanup(now){await db.prepare('DELETE FROM hospital_alert_requests WHERE created_at<?').bind(now-86400000).run()}
 };
}
