const allowedOrigins=new Set([
  'https://spaflow-tn-spa-bmt-667.web.app',
  'https://spaflow.familybox.vn',
]);

export const isAllowedSpaFlowOrigin=origin=>allowedOrigins.has(origin);
