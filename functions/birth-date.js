// An empty value is allowed for customers who do not share a birth date.
export function validBirthDate(value,today){
  if(value===undefined||value===null||value==='') return true;
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'0001-01-01'||value>today) return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
