// Booking creation only needs the catalog, customers and appointments on the
// requested day. The tenant revision is still read and written by the caller.
export async function orderData(tx,records,date,unpack){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))
  throw Object.assign(new Error('Ngày không hợp lệ.'),{httpCode:400});
 const [base,day]=await Promise.all([
  tx.get(records.where('kind','in',['customers','services','staff'])),
  tx.get(records.where('data.date','==',date))
 ]);
 return unpack({docs:[...base.docs,...day.docs.filter(d=>d.data().kind==='bookings')]});
}
