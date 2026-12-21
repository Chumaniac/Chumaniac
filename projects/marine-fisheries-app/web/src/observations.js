export function forecastState(prediction,stale,now){
 if(stale)return 'cached';
 if(!prediction||![prediction.point,prediction.lower,prediction.upper,prediction.validUntil].every(Number.isFinite))return 'missing';
 return prediction.validUntil<=now?'expired':'current';
}

// Use the same ordered minutes as the chart. Keep the most recent tied peak.
export function observationRange(series){
 let first,last,peak;
 for(const row of series){
  if(!Number.isSafeInteger(row?.count)||row.count<0||typeof row.minute!=='string')continue;
  first??=row;last=row;
  if(!peak||peak.count<=row.count)peak=row;
 }
 if(!first)return null;
 const label=row=>row.minute.slice(0,16).replace('T',' ')+' · '+row.count+' 条';
 return {first:label(first),last:label(last),peak:label(peak)};
}
