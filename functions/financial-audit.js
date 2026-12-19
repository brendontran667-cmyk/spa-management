// Financial changes are recorded separately from editable business records.
export function financialEvent(action,actor,details,now=new Date()){
 return {action,actor,details,at:now.toISOString()};
}
