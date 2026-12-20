// Read the requested day and catalog plus only the customer records needed.
export async function orderData(tx,records,body,unpack){
 const date=body?.date;
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))
  throw Object.assign(new Error('Ngày không hợp lệ.'),{httpCode:400});
 const queries=[tx.get(records.where('kind','in',['services','staff'])),tx.get(records.where('data.date','==',date))];
 if(body.customerId&&/^[a-f0-9-]{36}$/.test(body.customerId))queries.push(tx.get(records.doc(body.customerId)));
 else if(typeof body.phone==='string'&&body.phone.trim())queries.push(tx.get(records.where('data.phone','==',body.phone.trim())));
 const [base,day,customer]=await Promise.all(queries);
 const extra=customer?(customer.docs||[customer]).filter(d=>d.exists&&d.data()?.kind==='customers'):[];
 return unpack({docs:[...base.docs,...day.docs.filter(d=>d.data().kind==='bookings'),...extra]});
}
