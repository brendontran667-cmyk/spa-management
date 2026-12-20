// Planning estimate. Rates are supplied by the operator for the actual region.
const n=(name,def)=>Number(process.env[name]??def);
const shops=n('SHOPS',10),orders=n('ORDERS_PER_SHOP_DAY',40),days=n('DAYS',30);
const staff=n('STAFF_PER_SHOP',8),services=n('SERVICES_PER_SHOP',15),customers=n('MATCHING_CUSTOMERS',1);
const views=n('STATE_VIEWS_PER_SHOP_DAY',100),activeBookings=n('ACTIVE_BOOKINGS',40),devices=n('DEVICES_PER_SHOP',8);
for(const v of [shops,orders,days,staff,services,customers,views,activeBookings,devices])if(!Number.isFinite(v)||v<0)throw Error('Invalid workload');
const orderCount=shops*orders*days,states=shops*views*days;
// Includes a minimum document read for empty Firestore queries. Retries,
// listeners, scheduled jobs, backups, networking and storage are additional.
const reads=orderCount*(staff+services+customers+2)+states*(50+staff+services+devices+activeBookings);
const writes=orderCount*4;
const readRate=n('USD_PER_100K_READS',0),writeRate=n('USD_PER_100K_WRITES',0);
console.log(JSON.stringify({assumptions:{shops,orders,days,staff,services,customers,views,activeBookings,devices},modeled:{reads,writes,estimatedUSD:readRate||writeRate?Number((reads/100000*readRate+writes/100000*writeRate).toFixed(2)):null},excludes:'retries, sync, backup, storage, network, functions and free quotas'},null,2));
