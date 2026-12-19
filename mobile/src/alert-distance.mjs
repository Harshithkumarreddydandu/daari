export const MIN_ALERT_METRES=500,MAX_ALERT_METRES=100000;
export function validAlertDistance(metres){return Number.isFinite(metres)&&metres>=MIN_ALERT_METRES&&metres<=MAX_ALERT_METRES}
export function parseAlertKm(text){
 const value=text.trim().replace(',','.');
 if(!/^\d+(?:\.\d{0,3})?$/.test(value))return null;
 const metres=Math.round(Number(value)*1000);
 return validAlertDistance(metres)?metres:null;
}
